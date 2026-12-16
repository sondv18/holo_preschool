// SPDX-License-Identifier: GPL-3.0-or-later
// Điểm danh đến / về, đón trả, báo nghỉ (docs/02-dac-ta.md mục 5: BR-07..13).
import type { z } from 'zod';
import {
  ageMonths,
  hmToMin,
  lateFee,
  leaveOnTime,
  minuteOf,
  dayOf,
  nextPeriod,
  type AbsentInput,
  type CheckInInput,
  type CheckOutInput,
  type DayState,
  type LeaveDto,
  type LeaveInput,
  type PickupOptionDto,
  type RollDto,
  type RollItemDto,
  type UndoInput,
  type VoidInput,
} from '@preschool/shared';
import type { Actor, AppContext } from '../core/context.ts';
import type { Row } from '../db/database.ts';
import { badRequest, conflict, notFound } from '../core/errors.ts';
import { uuidv7 } from '../core/ids.ts';
import { requirePerm } from './perm.ts';
import { getShop, shopDay } from './shop.ts';
import { getPolicy } from './policy.ts';
import { loadClass } from './classes.ts';
import { loadChild } from './children.ts';
import { addCharge } from './fees.ts';

const tz = (ctx: AppContext) => getShop(ctx).timezone || undefined;

// ---------- báo nghỉ (BR-12, BR-13)
export function leaveDto(ctx: AppContext, r: Row): LeaveDto {
  const cutoff = hmToMin(getPolicy(ctx).mealCutoff);
  return {
    id: r.id,
    childId: r.child_id,
    fromDay: r.from_day,
    toDay: r.to_day,
    reason: r.reason,
    source: r.source,
    reportedAt: r.reported_at,
    reportedDay: r.reported_day,
    reportedMin: r.reported_min,
    onTime: leaveOnTime(r.reported_day, r.reported_min, r.from_day, cutoff),
    status: r.status,
    createdBy: r.user_name ?? null,
  };
}

export function addLeave(ctx: AppContext, actor: Actor, childId: string, i: z.infer<typeof LeaveInput>): LeaveDto {
  requirePerm(actor, 'attendance.mark');
  const id = uuidv7();
  const now = ctx.now();
  ctx.db.tx(() => {
    const ch = loadChild(ctx, actor, childId);
    if (!['active', 'reserved'].includes(ch.status)) throw conflict('NOT_ACTIVE', 'Trẻ không còn đi học');
    if (ctx.db.get("SELECT 1 FROM leaves WHERE child_id = ? AND status = 'open' AND from_day <= ? AND to_day >= ?", childId, i.toDay, i.fromDay)) throw conflict('LEAVE_OVERLAP', 'Đã có báo nghỉ trùng ngày');
    ctx.db.run(
      'INSERT INTO leaves(id, child_id, from_day, to_day, reason, source, reported_at, reported_day, reported_min, status, created_by) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
      id,
      childId,
      i.fromDay,
      i.toDay,
      i.reason,
      i.source,
      now,
      dayOf(now, tz(ctx)),
      minuteOf(now, tz(ctx)),
      'open',
      actor.userId,
    );
    ctx.audit(actor, 'leave.add', 'child', childId, i);
  });
  ctx.notify('attendance', 'meals');
  return leaveDto(ctx, ctx.db.get<Row>('SELECT * FROM leaves WHERE id = ?', id)!);
}

export function voidLeave(ctx: AppContext, actor: Actor, id: string, i: z.infer<typeof VoidInput>): void {
  requirePerm(actor, 'attendance.mark');
  ctx.db.tx(() => {
    const l = ctx.db.get<Row>("SELECT * FROM leaves WHERE id = ? AND status = 'open'", id);
    if (!l) throw notFound('Báo nghỉ');
    loadChild(ctx, actor, l.child_id);
    ctx.db.run("UPDATE leaves SET status = 'void', voided_by = ?, voided_at = ?, void_reason = ? WHERE id = ?", actor.userId, ctx.now(), i.reason, id);
    ctx.audit(actor, 'leave.void', 'child', l.child_id, { leave: l, reason: i.reason });
  });
  ctx.notify('attendance', 'meals');
}

/** Báo nghỉ đang hiệu lực của trẻ phủ ngày `day` (bản báo sớm nhất). */
function leaveOn(ctx: AppContext, childId: string, day: string): Row | undefined {
  return ctx.db.get<Row>("SELECT * FROM leaves WHERE child_id = ? AND status = 'open' AND from_day <= ? AND to_day >= ? ORDER BY reported_at LIMIT 1", childId, day, day);
}
/** BR-13: ngày `day` có báo nghỉ kịp giờ chốt không. */
function leaveOnTimeFor(ctx: AppContext, l: Row, day: string): boolean {
  return leaveOnTime(l.reported_day, l.reported_min, day, hmToMin(getPolicy(ctx).mealCutoff));
}

/**
 * Ngày được hoàn tiền ăn / giảm trừ của trẻ trong danh sách ngày: `pause` = ngày bảo lưu,
 * `notice` = nghỉ có báo kịp giờ chốt mà không đi học (BR-13, BR-18, BR-19).
 */
export function refundableDays(ctx: AppContext, childId: string, days: string[]): { pause: string[]; notice: string[] } {
  const pause: string[] = [];
  const notice: string[] = [];
  if (!days.length) return { pause, notice };
  const pauses = ctx.db.all<Row>('SELECT from_day, until_day FROM child_pauses WHERE child_id = ?', childId);
  const present = new Set(
    ctx.db.all<Row>("SELECT day FROM attendance WHERE child_id = ? AND status = 'present' AND day >= ? AND day <= ?", childId, days[0], days[days.length - 1]).map((r) => r.day as string),
  );
  for (const d of days) {
    if (present.has(d)) continue;
    if (pauses.some((p) => p.from_day <= d && p.until_day >= d)) pause.push(d);
    else {
      const l = leaveOn(ctx, childId, d);
      if (l && leaveOnTimeFor(ctx, l, d)) notice.push(d);
    }
  }
  return { pause, notice };
}

// ---------- danh sách điểm danh của lớp trong ngày
/** Trẻ thuộc lớp vào ngày `day` (đang xếp lớp, không bảo lưu ngày đó). */
export function childrenOfClassOn(ctx: AppContext, classId: string, day: string): Row[] {
  return ctx.db.all<Row>(
    `SELECT ch.* FROM class_members m JOIN children ch ON ch.id = m.child_id
     WHERE m.class_id = ? AND m.from_day <= ? AND (m.to_day IS NULL OR m.to_day >= ?)
       AND NOT EXISTS (SELECT 1 FROM child_pauses p WHERE p.child_id = ch.id AND p.from_day <= ? AND p.until_day >= ?)
     ORDER BY ch.name COLLATE NOCASE`,
    classId,
    day,
    day,
    day,
    day,
  );
}

/** Trạng thái trong ngày của một trẻ. */
export function dayState(ctx: AppContext, childId: string, day: string, att: Row | undefined, today: string): { state: DayState; leave: Row | undefined } {
  const leave = leaveOn(ctx, childId, day);
  if (att?.status === 'present') return { state: att.check_out_at ? 'out' : 'present', leave };
  if (leave) return { state: leaveOnTimeFor(ctx, leave, day) ? 'notice' : 'absent', leave };
  if (att?.status === 'absent') return { state: 'absent', leave };
  return { state: day < today ? 'absent' : 'pending', leave };
}

export function roll(ctx: AppContext, actor: Actor, classId: string, day: string): RollDto {
  requirePerm(actor, 'attendance.mark');
  const c = loadClass(ctx, actor, classId);
  const today = shopDay(ctx);
  const names = new Map(ctx.db.all<Row>('SELECT id, full_name FROM users').map((u) => [u.id as string, u.full_name as string]));
  const items: RollItemDto[] = childrenOfClassOn(ctx, classId, day).map((ch) => {
    const att = ctx.db.get<Row>('SELECT * FROM attendance WHERE child_id = ? AND day = ?', ch.id, day);
    const { state, leave } = dayState(ctx, ch.id, day, att, today);
    const fee = att ? ((ctx.db.get<Row>("SELECT net FROM fee_charges WHERE kind = 'late' AND ref_id = ? AND status = 'open'", att.id)?.net as number) ?? 0) : 0;
    return {
      childId: ch.id,
      code: ch.code,
      name: ch.name,
      nickname: ch.nickname,
      gender: ch.gender,
      ageMonths: ageMonths(ch.birth_day, day),
      allergies: JSON.parse(ch.allergies_json),
      state,
      checkInAt: att?.check_in_at ?? null,
      checkInBy: att?.check_in_by ? (names.get(att.check_in_by) ?? null) : null,
      broughtBy: att?.brought_by ?? '',
      checkOutAt: att?.check_out_at ?? null,
      checkOutBy: att?.check_out_by ? (names.get(att.check_out_by) ?? null) : null,
      pickupName: att?.pickup_name ?? null,
      pickupRelation: att?.pickup_relation ?? null,
      lateMinutes: att?.late_minutes ?? 0,
      lateFee: fee,
      leaveReason: leave?.reason ?? null,
      note: att ? [att.in_note, att.out_note].filter(Boolean).join(' · ') : '',
      hasDailyNote: !!ctx.db.get('SELECT 1 FROM daily_notes WHERE child_id = ? AND day = ?', ch.id, day),
    };
  });
  const counts = { total: items.length, present: 0, out: 0, notice: 0, absent: 0, pending: 0 };
  for (const it of items) counts[it.state]++;
  return { day, classId, className: c.name, pickupEnd: getPolicy(ctx).pickupEnd, items, counts };
}

// ---------- đến, nghỉ, về
/** BR-07: chỉ trẻ thuộc lớp người điểm danh phụ trách, đang học ngày đó, không điểm danh ngày chưa tới. */
function assertMarkable(ctx: AppContext, actor: Actor, childId: string, day: string): Row {
  requirePerm(actor, 'attendance.mark');
  if (day > shopDay(ctx)) throw badRequest('Không điểm danh ngày chưa tới');
  const ch = loadChild(ctx, actor, childId);
  const m = ctx.db.get<Row>('SELECT * FROM class_members WHERE child_id = ? AND from_day <= ? AND (to_day IS NULL OR to_day >= ?)', childId, day, day);
  if (!m) throw conflict('NOT_IN_CLASS', 'Trẻ không thuộc lớp nào vào ngày này');
  if (ctx.db.get('SELECT 1 FROM child_pauses WHERE child_id = ? AND from_day <= ? AND until_day >= ?', childId, day, day)) throw conflict('RESERVED', 'Trẻ đang bảo lưu');
  return { ...ch, class_id: m.class_id };
}

export function checkIn(ctx: AppContext, actor: Actor, i: z.infer<typeof CheckInInput>): void {
  const day = i.day ?? shopDay(ctx);
  ctx.db.tx(() => {
    const ch = assertMarkable(ctx, actor, i.childId, day);
    const cur = ctx.db.get<Row>('SELECT * FROM attendance WHERE child_id = ? AND day = ?', i.childId, day);
    const now = ctx.now();
    if (cur?.status === 'present') throw conflict('ALREADY_IN', 'Trẻ đã điểm danh đến');
    if (cur)
      ctx.db.run("UPDATE attendance SET status='present', class_id=?, check_in_at=?, check_in_by=?, brought_by=?, in_note=?, updated_at=? WHERE id=?", ch.class_id, now, actor.userId, i.broughtBy, i.note, now, cur.id);
    else
      ctx.db.run(
        "INSERT INTO attendance(id, child_id, class_id, day, status, check_in_at, check_in_by, brought_by, in_note, created_at, updated_at) VALUES (?,?,?,?,'present',?,?,?,?,?,?)",
        uuidv7(),
        i.childId,
        ch.class_id,
        day,
        now,
        actor.userId,
        i.broughtBy,
        i.note,
        now,
        now,
      );
    ctx.audit(actor, 'attendance.in', 'child', i.childId, { day, broughtBy: i.broughtBy, before: cur?.status ?? null });
  });
  ctx.notify('attendance');
}

/** BR-08: đánh nghỉ khi trẻ đã đến thì chặn. */
export function markAbsent(ctx: AppContext, actor: Actor, i: z.infer<typeof AbsentInput>): void {
  const day = i.day ?? shopDay(ctx);
  ctx.db.tx(() => {
    const ch = assertMarkable(ctx, actor, i.childId, day);
    const cur = ctx.db.get<Row>('SELECT * FROM attendance WHERE child_id = ? AND day = ?', i.childId, day);
    if (cur?.status === 'present') throw conflict('ALREADY_IN', 'Trẻ đã đến, không đánh nghỉ được');
    const now = ctx.now();
    if (cur) ctx.db.run('UPDATE attendance SET in_note = ?, updated_at = ? WHERE id = ?', i.note, now, cur.id);
    else ctx.db.run("INSERT INTO attendance(id, child_id, class_id, day, status, in_note, created_at, updated_at) VALUES (?,?,?,?,'absent',?,?,?)", uuidv7(), i.childId, ch.class_id, day, i.note, now, now);
    ctx.audit(actor, 'attendance.absent', 'child', i.childId, { day, note: i.note });
  });
  ctx.notify('attendance', 'meals');
}

/** BR-09: người đón được ủy quyền, còn hạn, đang dùng. */
function pickupBlock(g: Row, childId: string, day: string): string | null {
  if (g.child_id !== childId) return 'Không phải người giám hộ của trẻ này';
  if (!g.active) return 'Người này đã bị ngừng ủy quyền';
  if (!g.can_pickup) return 'Không được ủy quyền đón trẻ';
  if (g.valid_until && g.valid_until < day) return `Ủy quyền đã hết hạn ngày ${g.valid_until}`;
  return null;
}

export function pickupOptions(ctx: AppContext, actor: Actor, childId: string): PickupOptionDto[] {
  requirePerm(actor, 'attendance.mark');
  loadChild(ctx, actor, childId);
  const day = shopDay(ctx);
  return ctx.db
    .all<Row>('SELECT * FROM guardians WHERE child_id = ? ORDER BY can_pickup DESC, is_primary DESC, created_at', childId)
    .filter((g) => g.active || g.can_pickup)
    .map((g) => ({ id: g.id, name: g.name, relation: g.relation, phone: g.phone, idNote: g.id_note, photo: g.photo ?? null, blocked: pickupBlock(g, childId, day) }));
}

/** BR-09, BR-10: giao trẻ cho người được ủy quyền; ghi giờ, người đón; đón muộn lập phí vào kỳ tháng sau. */
export function checkOut(ctx: AppContext, actor: Actor, i: z.infer<typeof CheckOutInput>): { lateMinutes: number; lateFee: number } {
  const day = shopDay(ctx);
  let out = { lateMinutes: 0, lateFee: 0 };
  // Ghi nhật ký lần từ chối giao trẻ (ngoài transaction để không bị hoàn tác cùng lỗi)
  const g0 = ctx.db.get<Row>('SELECT * FROM guardians WHERE id = ?', i.guardianId);
  const block0 = g0 ? pickupBlock(g0, i.childId, day) : 'Không tìm thấy người đón';
  if (block0) {
    loadChild(ctx, actor, i.childId);
    ctx.audit(actor, 'pickup.denied', 'child', i.childId, { guardianId: i.guardianId, name: g0?.name ?? null, reason: block0 });
    throw conflict('PICKUP_NOT_AUTHORIZED', `Không giao trẻ: ${block0}`);
  }
  ctx.db.tx(() => {
    assertMarkable(ctx, actor, i.childId, day);
    const att = ctx.db.get<Row>('SELECT * FROM attendance WHERE child_id = ? AND day = ?', i.childId, day);
    if (!att || att.status !== 'present') throw conflict('NOT_IN', 'Trẻ chưa điểm danh đến');
    if (att.check_out_at) throw conflict('ALREADY_OUT', 'Trẻ đã được đón');
    const g = ctx.db.get<Row>('SELECT * FROM guardians WHERE id = ?', i.guardianId);
    const block = g ? pickupBlock(g, i.childId, day) : 'Không tìm thấy người đón';
    if (block) throw conflict('PICKUP_NOT_AUTHORIZED', `Không giao trẻ: ${block}`);
    const now = ctx.now();
    const p = getPolicy(ctx);
    const late = Math.max(0, minuteOf(now, tz(ctx)) - hmToMin(p.pickupEnd));
    const fee = lateFee(late, p);
    ctx.db.run(
      'UPDATE attendance SET check_out_at=?, check_out_by=?, guardian_id=?, pickup_name=?, pickup_relation=?, late_minutes=?, out_note=?, updated_at=? WHERE id=?',
      now,
      actor.userId,
      g!.id,
      g!.name,
      g!.relation,
      late,
      i.note,
      now,
      att.id,
    );
    if (fee)
      addCharge(ctx, actor, {
        childId: i.childId,
        classId: att.class_id,
        kind: 'late',
        period: nextPeriod(day.slice(0, 7)),
        qty: late,
        unitPrice: p.lateFeePerBlock,
        amount: fee,
        note: `${day} đón muộn ${late} phút`,
        refType: 'attendance',
        refId: att.id,
      });
    out = { lateMinutes: late, lateFee: fee };
    ctx.audit(actor, 'attendance.out', 'child', i.childId, { day, guardianId: g!.id, name: g!.name, relation: g!.relation, late, fee });
  });
  ctx.notify('attendance', 'fees');
  return out;
}

/** BR-11: hủy lượt điểm danh ghi nhầm (có lý do); phí đón muộn đi kèm cũng hủy. */
export function undo(ctx: AppContext, actor: Actor, i: z.infer<typeof UndoInput>): void {
  requirePerm(actor, 'attendance.undo');
  ctx.db.tx(() => {
    loadChild(ctx, actor, i.childId);
    const att = ctx.db.get<Row>('SELECT * FROM attendance WHERE child_id = ? AND day = ?', i.childId, i.day);
    if (!att) throw notFound('Lượt điểm danh');
    ctx.db.run("UPDATE fee_charges SET status='void', voided_by=?, voided_at=?, void_reason=? WHERE kind='late' AND ref_id=? AND status='open'", actor.userId, ctx.now(), i.reason, att.id);
    ctx.db.run('DELETE FROM attendance WHERE id = ?', att.id);
    ctx.audit(actor, 'attendance.undo', 'child', i.childId, { before: att, reason: i.reason });
  });
  ctx.notify('attendance', 'fees', 'meals');
}

/** Lịch sử điểm danh của trẻ (hồ sơ). */
export function attendanceHistory(ctx: AppContext, childId: string): { day: string; state: DayState; checkInAt: number | null; checkOutAt: number | null; pickupName: string | null; lateMinutes: number }[] {
  const today = shopDay(ctx);
  return ctx.db
    .all<Row>('SELECT * FROM attendance WHERE child_id = ? ORDER BY day DESC LIMIT 200', childId)
    .map((a) => ({ day: a.day, state: dayState(ctx, childId, a.day, a, today).state, checkInAt: a.check_in_at, checkOutAt: a.check_out_at, pickupName: a.pickup_name, lateMinutes: a.late_minutes }));
}
