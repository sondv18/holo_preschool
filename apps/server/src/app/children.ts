// SPDX-License-Identifier: GPL-3.0-or-later
// Hồ sơ trẻ, phụ huynh, người được ủy quyền đón, xếp lớp / chuyển lớp / bảo lưu / thôi học,
// sổ liên lạc, sức khỏe, sự cố (docs/02-dac-ta.md mục 3, 4, 7). Dữ liệu trẻ em là nhạy cảm (BR-06, BR-30).
import type { z } from 'zod';
import {
  AGE_GROUP_MONTHS,
  ageMonths,
  normalizeSearch,
  roleCan,
  type ChildDetailDto,
  type ChildDto,
  type ChildInput,
  type DailyNoteDto,
  type DailyNoteInput,
  type GuardianDto,
  type GuardianInput,
  type HealthDto,
  type HealthInput,
  type IncidentDto,
  type IncidentInput,
  type PlaceInput,
  type ReserveInput,
  type ResumeInput,
  type TransferInput,
  type WithdrawInput,
  type AgeGroup,
} from '@preschool/shared';
import type { Actor, AppContext } from '../core/context.ts';
import type { Row } from '../db/database.ts';
import { badRequest, conflict, forbidden, notFound } from '../core/errors.ts';
import { nextCode } from '../core/codes.ts';
import { uuidv7 } from '../core/ids.ts';
import { requirePerm } from './perm.ts';
import { shopDay } from './shop.ts';
import { assertBranch, assertChildScope, classScope } from './scope.ts';
import { occupied } from './classes.ts';
import { attendanceHistory, leaveDto } from './attendance.ts';
import { chargesOf, discountsOf, paymentsOf, servicesOf, totalsOf, withdrawCredit } from './fees.ts';

// ---------- hồ sơ trẻ
const CHILD_SQL = `SELECT ch.*, c.name AS class_name, m.class_id,
  (SELECT g.name FROM guardians g WHERE g.child_id = ch.id AND g.active = 1 ORDER BY g.is_primary DESC, g.created_at LIMIT 1) AS parent_name,
  (SELECT g.phone FROM guardians g WHERE g.child_id = ch.id AND g.active = 1 ORDER BY g.is_primary DESC, g.created_at LIMIT 1) AS parent_phone
  FROM children ch
  LEFT JOIN class_members m ON m.id = (SELECT x.id FROM class_members x WHERE x.child_id = ch.id ORDER BY (x.to_day IS NULL) DESC, x.from_day DESC LIMIT 1)
  LEFT JOIN classes c ON c.id = m.class_id`;

export function childDto(ctx: AppContext, r: Row, withBalance: boolean): ChildDto {
  return {
    id: r.id,
    code: r.code,
    name: r.name,
    nickname: r.nickname,
    gender: r.gender,
    birthDay: r.birth_day,
    branchId: r.branch_id,
    address: r.address,
    allergies: JSON.parse(r.allergies_json),
    allergyNote: r.allergy_note,
    healthNote: r.health_note,
    note: r.note,
    status: r.status,
    classId: r.class_id ?? null,
    className: r.class_name ?? null,
    ageMonths: ageMonths(r.birth_day, shopDay(ctx)),
    parentName: r.parent_name ?? '',
    parentPhone: r.parent_phone ?? '',
    balance: withBalance ? totalsOf(ctx, r.id).balance : null,
    hasPhoto: !!r.photo,
    createdAt: r.created_at,
  };
}

export function loadChild(ctx: AppContext, actor: Actor, id: string): Row {
  const c = ctx.db.get<Row>('SELECT * FROM children WHERE id = ?', id);
  if (!c) throw notFound('Trẻ');
  assertChildScope(ctx, actor, c);
  return c;
}

export function listChildren(ctx: AppContext, actor: Actor, q: { q?: string; status?: string; classId?: string }): ChildDto[] {
  requirePerm(actor, 'child.view');
  const scope = classScope(ctx, actor);
  const needle = normalizeSearch(q.q ?? '');
  const withBal = roleCan(actor.role, 'fee.view');
  return ctx.db
    .all<Row>(
      `${CHILD_SQL} WHERE (? IS NULL OR ch.branch_id = ? OR ch.branch_id IS NULL) AND (? IS NULL OR ch.status = ?) AND (? IS NULL OR m.class_id = ?)
       ORDER BY ch.status = 'active' DESC, ch.name COLLATE NOCASE LIMIT 2000`,
      actor.branchId,
      actor.branchId,
      q.status || null,
      q.status || null,
      q.classId || null,
      q.classId || null,
    )
    .filter((r) => (!scope || (r.class_id && scope.includes(r.class_id))) && (!needle || (r.search_text as string).includes(needle)))
    .map((r) => childDto(ctx, r, withBal));
}

function searchText(ctx: AppContext, childId: string, c: { code: string; name: string; nickname: string }): string {
  const gs = ctx.db.all<Row>('SELECT name, phone FROM guardians WHERE child_id = ? AND active = 1', childId);
  return normalizeSearch([c.code, c.name, c.nickname, ...gs.flatMap((g) => [g.name, g.phone])].join(' '));
}
function refreshSearch(ctx: AppContext, childId: string): void {
  const c = ctx.db.get<Row>('SELECT code, name, nickname FROM children WHERE id = ?', childId)!;
  ctx.db.run('UPDATE children SET search_text = ? WHERE id = ?', searchText(ctx, childId, c as never), childId);
}

/** BR-04: mã trẻ TRnnnnn tự cấp; ảnh chỉ người có quyền sửa hồ sơ đổi. */
export function saveChild(ctx: AppContext, actor: Actor, id: string | null, i: z.infer<typeof ChildInput>): ChildDto {
  requirePerm(actor, 'child.manage');
  assertBranch(actor, i.branchId);
  const branchId = i.branchId ?? actor.branchId;
  if (branchId && !ctx.db.get('SELECT 1 FROM branches WHERE id = ?', branchId)) throw notFound('Cơ sở');
  const now = ctx.now();
  const cid = id ?? uuidv7();
  ctx.db.tx(() => {
    if (id) {
      const cur = loadChild(ctx, actor, id);
      ctx.db.run(
        'UPDATE children SET name=?, nickname=?, gender=?, birth_day=?, branch_id=?, address=?, allergies_json=?, allergy_note=?, health_note=?, note=?, photo=?, updated_at=? WHERE id=?',
        i.name,
        i.nickname,
        i.gender,
        i.birthDay,
        branchId,
        i.address,
        JSON.stringify(i.allergies),
        i.allergyNote,
        i.healthNote,
        i.note,
        i.photo,
        now,
        id,
      );
      const { photo: _p1, search_text: _s, ...before } = cur;
      const { photo: _p2, ...after } = i;
      ctx.audit(actor, 'child.update', 'child', id, { before, after, photoChanged: cur.photo !== i.photo });
    } else {
      const code = nextCode(ctx.db, 'children', 'TR', 5);
      ctx.db.run(
        `INSERT INTO children(id, code, name, nickname, gender, birth_day, branch_id, address, allergies_json, allergy_note, health_note, note, photo, status, created_by, created_at, updated_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,'pending',?,?,?)`,
        cid,
        code,
        i.name,
        i.nickname,
        i.gender,
        i.birthDay,
        branchId,
        i.address,
        JSON.stringify(i.allergies),
        i.allergyNote,
        i.healthNote,
        i.note,
        i.photo,
        actor.userId,
        now,
        now,
      );
      const { photo: _p, ...rest } = i;
      ctx.audit(actor, 'child.create', 'child', cid, { ...rest, code });
    }
    refreshSearch(ctx, cid);
  });
  ctx.notify('children');
  return childDto(ctx, ctx.db.get<Row>(`${CHILD_SQL} WHERE ch.id = ?`, cid)!, roleCan(actor.role, 'fee.view'));
}

/** Ảnh trẻ (để nhận diện khi đón): chỉ người xem được hồ sơ. */
export function childPhoto(ctx: AppContext, actor: Actor, id: string): string | null {
  requirePerm(actor, 'child.view');
  return loadChild(ctx, actor, id).photo ?? null;
}

// ---------- phụ huynh, người được ủy quyền đón (BR-05)
export function guardianDto(r: Row): GuardianDto {
  return {
    id: r.id,
    childId: r.child_id,
    name: r.name,
    relation: r.relation,
    phone: r.phone,
    isPrimary: !!r.is_primary,
    canPickup: !!r.can_pickup,
    idNote: r.id_note,
    validUntil: r.valid_until,
    note: r.note,
    photo: r.photo ?? null,
    active: !!r.active,
    createdBy: r.user_name ?? null,
    updatedAt: r.updated_at,
  };
}
export const guardiansOf = (ctx: AppContext, childId: string): GuardianDto[] =>
  ctx.db
    .all<Row>('SELECT g.*, u.full_name AS user_name FROM guardians g LEFT JOIN users u ON u.id = g.created_by WHERE g.child_id = ? ORDER BY g.active DESC, g.is_primary DESC, g.created_at', childId)
    .map(guardianDto);

export function saveGuardian(ctx: AppContext, actor: Actor, childId: string, id: string | null, i: z.infer<typeof GuardianInput>): GuardianDto {
  requirePerm(actor, 'child.manage');
  const gid = id ?? uuidv7();
  const now = ctx.now();
  ctx.db.tx(() => {
    loadChild(ctx, actor, childId);
    if (i.isPrimary) ctx.db.run('UPDATE guardians SET is_primary = 0 WHERE child_id = ? AND id <> ?', childId, gid);
    if (id) {
      const cur = ctx.db.get<Row>('SELECT * FROM guardians WHERE id = ? AND child_id = ?', id, childId);
      if (!cur) throw notFound('Người giám hộ');
      ctx.db.run(
        'UPDATE guardians SET name=?, relation=?, phone=?, is_primary=?, can_pickup=?, id_note=?, valid_until=?, note=?, photo=?, active=?, updated_at=? WHERE id=?',
        i.name,
        i.relation,
        i.phone,
        i.isPrimary ? 1 : 0,
        i.canPickup ? 1 : 0,
        i.idNote,
        i.validUntil,
        i.note,
        i.photo,
        i.active ? 1 : 0,
        now,
        id,
      );
      const { photo: _a, ...before } = cur;
      const { photo: _b, ...after } = i;
      ctx.audit(actor, 'guardian.update', 'guardian', id, { childId, before, after, photoChanged: cur.photo !== i.photo });
    } else {
      ctx.db.run(
        `INSERT INTO guardians(id, child_id, name, relation, phone, is_primary, can_pickup, id_note, valid_until, note, photo, active, created_by, created_at, updated_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        gid,
        childId,
        i.name,
        i.relation,
        i.phone,
        i.isPrimary ? 1 : 0,
        i.canPickup ? 1 : 0,
        i.idNote,
        i.validUntil,
        i.note,
        i.photo,
        i.active ? 1 : 0,
        actor.userId,
        now,
        now,
      );
      const { photo: _c, ...rest } = i;
      ctx.audit(actor, 'guardian.create', 'guardian', gid, { childId, ...rest });
    }
    refreshSearch(ctx, childId);
  });
  ctx.notify('children');
  return guardiansOf(ctx, childId).find((g) => g.id === gid)!;
}

// ---------- xếp lớp, chuyển lớp, bảo lưu, thôi học
function membersOf(ctx: AppContext, childId: string) {
  return ctx.db
    .all<Row>('SELECT m.*, c.name AS class_name FROM class_members m JOIN classes c ON c.id = m.class_id WHERE m.child_id = ? ORDER BY m.from_day DESC', childId)
    .map((r) => ({ id: r.id, classId: r.class_id, className: r.class_name, fromDay: r.from_day, toDay: r.to_day, endReason: r.end_reason }));
}
const openMember = (ctx: AppContext, childId: string): Row | undefined => ctx.db.get<Row>('SELECT * FROM class_members WHERE child_id = ? AND to_day IS NULL', childId);

function assertSeat(ctx: AppContext, actor: Actor, classId: string, child: Row, day: string): { warning: string | null } {
  const c = ctx.db.get<Row>('SELECT * FROM classes WHERE id = ?', classId);
  if (!c || !c.active) throw notFound('Lớp đang hoạt động');
  assertBranch(actor, c.branch_id);
  if (child.branch_id && child.branch_id !== c.branch_id) throw badRequest('Lớp thuộc cơ sở khác với hồ sơ trẻ');
  const y = ctx.db.get<Row>('SELECT * FROM school_years WHERE id = ?', c.school_year_id)!;
  if (day < y.from_day || day > y.to_day) throw badRequest(`Ngày ngoài năm học ${y.name}`);
  // BR-01: đủ sĩ số
  if (occupied(ctx, classId) >= c.capacity) throw conflict('CLASS_FULL', `Lớp ${c.name} đã đủ ${c.capacity} trẻ`);
  // BR-03: lệch độ tuổi của khối → cảnh báo, không chặn
  const [lo, hi] = AGE_GROUP_MONTHS[c.age_group as AgeGroup];
  const age = ageMonths(child.birth_day, day);
  return { warning: age < lo || age >= hi ? `Trẻ ${age} tháng tuổi, lệch độ tuổi của khối lớp` : null };
}

/** Nhập học / xếp lớp lần đầu. */
export function place(ctx: AppContext, actor: Actor, childId: string, i: z.infer<typeof PlaceInput>): { child: ChildDto; warning: string | null } {
  requirePerm(actor, 'child.lifecycle');
  let warning: string | null = null;
  ctx.db.tx(() => {
    const ch = loadChild(ctx, actor, childId);
    if (openMember(ctx, childId)) throw conflict('ALREADY_PLACED', 'Trẻ đang có lớp, dùng Chuyển lớp');
    if (['withdrawn', 'graduated'].includes(ch.status) && ch.end_day && i.fromDay <= ch.end_day) throw badRequest('Ngày nhập học lại phải sau ngày thôi học');
    warning = assertSeat(ctx, actor, i.classId, ch, i.fromDay).warning;
    const mid = uuidv7();
    ctx.db.run('INSERT INTO class_members(id, child_id, class_id, from_day, created_by, created_at) VALUES (?,?,?,?,?,?)', mid, childId, i.classId, i.fromDay, actor.userId, ctx.now());
    ctx.db.run("UPDATE children SET status = 'active', end_day = NULL, end_reason = NULL, branch_id = COALESCE(branch_id, (SELECT branch_id FROM classes WHERE id = ?)), updated_at = ? WHERE id = ?", i.classId, ctx.now(), childId);
    ctx.audit(actor, 'child.place', 'child', childId, { ...i, warning });
  });
  ctx.notify('children', 'classes');
  return { child: childDto(ctx, ctx.db.get<Row>(`${CHILD_SQL} WHERE ch.id = ?`, childId)!, roleCan(actor.role, 'fee.view')), warning };
}

/** BR-23: chuyển lớp từ ngày `day`; khoản tháng đang chạy giữ nguyên, tháng sau tính theo lớp mới. */
export function transfer(ctx: AppContext, actor: Actor, childId: string, i: z.infer<typeof TransferInput>): { warning: string | null } {
  requirePerm(actor, 'child.lifecycle');
  let warning: string | null = null;
  ctx.db.tx(() => {
    const ch = loadChild(ctx, actor, childId);
    const m = openMember(ctx, childId);
    if (!m) throw conflict('NOT_PLACED', 'Trẻ chưa có lớp');
    if (m.class_id === i.toClassId) throw badRequest('Trẻ đang ở lớp này');
    if (i.day <= m.from_day) throw badRequest('Ngày chuyển phải sau ngày vào lớp hiện tại');
    warning = assertSeat(ctx, actor, i.toClassId, ch, i.day).warning;
    ctx.db.run('UPDATE class_members SET to_day = ?, end_reason = ? WHERE id = ?', prevDay(i.day), `Chuyển lớp: ${i.reason}`, m.id);
    ctx.db.run('INSERT INTO class_members(id, child_id, class_id, from_day, created_by, created_at) VALUES (?,?,?,?,?,?)', uuidv7(), childId, i.toClassId, i.day, actor.userId, ctx.now());
    ctx.audit(actor, 'child.transfer', 'child', childId, { fromClassId: m.class_id, ...i, warning });
  });
  ctx.notify('children', 'classes', 'attendance');
  return { warning };
}
const prevDay = (d: string) => {
  const x = new Date(`${d}T00:00:00Z`);
  x.setUTCDate(x.getUTCDate() - 1);
  return x.toISOString().slice(0, 10);
};

/** BR-24: bảo lưu giữ chỗ; những ngày bảo lưu không tính học phí, tiền ăn, không điểm danh. */
export function reserve(ctx: AppContext, actor: Actor, childId: string, i: z.infer<typeof ReserveInput>): void {
  requirePerm(actor, 'child.lifecycle');
  ctx.db.tx(() => {
    const ch = loadChild(ctx, actor, childId);
    if (ch.status !== 'active') throw conflict('NOT_ACTIVE', 'Chỉ bảo lưu trẻ đang học');
    if (!openMember(ctx, childId)) throw conflict('NOT_PLACED', 'Trẻ chưa có lớp');
    if (ctx.db.get('SELECT 1 FROM child_pauses WHERE child_id = ? AND from_day <= ? AND until_day >= ?', childId, i.until, i.from)) throw conflict('PAUSE_OVERLAP', 'Trùng khoảng bảo lưu khác');
    if (ctx.db.get("SELECT 1 FROM attendance WHERE child_id = ? AND day >= ? AND day <= ? AND status = 'present'", childId, i.from, i.until)) throw conflict('HAS_ATTENDANCE', 'Trẻ đã đi học trong khoảng này');
    ctx.db.run('INSERT INTO child_pauses(id, child_id, from_day, until_day, reason, created_by, created_at) VALUES (?,?,?,?,?,?,?)', uuidv7(), childId, i.from, i.until, i.reason, actor.userId, ctx.now());
    ctx.db.run("UPDATE children SET status = 'reserved', updated_at = ? WHERE id = ?", ctx.now(), childId);
    ctx.audit(actor, 'child.reserve', 'child', childId, i);
  });
  ctx.notify('children', 'attendance', 'meals');
}

/** Đi học lại từ ngày `day`: rút ngắn khoảng bảo lưu đang có. */
export function resume(ctx: AppContext, actor: Actor, childId: string, i: z.infer<typeof ResumeInput>): void {
  requirePerm(actor, 'child.lifecycle');
  ctx.db.tx(() => {
    const ch = loadChild(ctx, actor, childId);
    if (ch.status !== 'reserved') throw conflict('NOT_RESERVED', 'Trẻ không bảo lưu');
    const p = ctx.db.get<Row>('SELECT * FROM child_pauses WHERE child_id = ? AND from_day <= ? AND until_day >= ? ORDER BY from_day DESC LIMIT 1', childId, i.day, prevDay(i.day));
    if (p) {
      if (i.day <= p.from_day) ctx.db.run('DELETE FROM child_pauses WHERE id = ?', p.id);
      else ctx.db.run('UPDATE child_pauses SET until_day = ? WHERE id = ?', prevDay(i.day), p.id);
    }
    ctx.db.run("UPDATE children SET status = 'active', updated_at = ? WHERE id = ?", ctx.now(), childId);
    ctx.audit(actor, 'child.resume', 'child', childId, i);
  });
  ctx.notify('children', 'attendance', 'meals');
}

/** BR-22: thôi học / ra trường từ ngày `day` (ngày đầu không học); ghi có phần đã thu trước. */
export function withdraw(ctx: AppContext, actor: Actor, childId: string, i: z.infer<typeof WithdrawInput>): { credit: number } {
  requirePerm(actor, 'child.withdraw');
  let credit = 0;
  ctx.db.tx(() => {
    const ch = loadChild(ctx, actor, childId);
    if (['withdrawn', 'graduated'].includes(ch.status)) throw conflict('ALREADY_ENDED', 'Trẻ đã thôi học');
    const m = openMember(ctx, childId);
    if (m && i.day <= m.from_day) throw badRequest('Ngày thôi học phải sau ngày vào lớp');
    if (ctx.db.get("SELECT 1 FROM attendance WHERE child_id = ? AND day >= ? AND status = 'present'", childId, i.day)) throw conflict('HAS_ATTENDANCE', 'Trẻ đã đi học từ ngày này');
    if (m) ctx.db.run('UPDATE class_members SET to_day = ?, end_reason = ? WHERE id = ?', prevDay(i.day), i.reason, m.id);
    ctx.db.run('UPDATE child_pauses SET until_day = ? WHERE child_id = ? AND until_day >= ?', prevDay(i.day), childId, i.day);
    ctx.db.run('DELETE FROM child_pauses WHERE child_id = ? AND until_day < from_day', childId);
    ctx.db.run('UPDATE child_services SET to_period = ? WHERE child_id = ? AND deleted_at IS NULL AND (to_period = \'\' OR to_period > ?)', i.day.slice(0, 7), childId, i.day.slice(0, 7));
    ctx.db.run('UPDATE children SET status = ?, end_day = ?, end_reason = ?, updated_at = ? WHERE id = ?', i.graduate ? 'graduated' : 'withdrawn', i.day, i.reason, ctx.now(), childId);
    credit = withdrawCredit(ctx, actor, childId, i.day, i.graduate);
    ctx.audit(actor, i.graduate ? 'child.graduate' : 'child.withdraw', 'child', childId, { ...i, credit });
  });
  ctx.notify('children', 'classes', 'fees', 'attendance', 'meals');
  return { credit };
}

// ---------- sổ liên lạc, sức khỏe, sự cố
function noteDto(r: Row): DailyNoteDto {
  return { id: r.id, childId: r.child_id, day: r.day, meal: r.meal, nap: r.nap, hygiene: r.hygiene, activity: r.activity, comment: r.comment, by: r.user_name ?? null, updatedAt: r.updated_at };
}
export function saveNote(ctx: AppContext, actor: Actor, i: z.infer<typeof DailyNoteInput>): DailyNoteDto {
  requirePerm(actor, 'child.care');
  if (i.day > shopDay(ctx)) throw badRequest('Không ghi sổ liên lạc cho ngày chưa tới');
  ctx.db.tx(() => {
    loadChild(ctx, actor, i.childId);
    ctx.db.run(
      `INSERT INTO daily_notes(id, child_id, day, meal, nap, hygiene, activity, comment, updated_by, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)
       ON CONFLICT(child_id, day) DO UPDATE SET meal=excluded.meal, nap=excluded.nap, hygiene=excluded.hygiene, activity=excluded.activity, comment=excluded.comment, updated_by=excluded.updated_by, updated_at=excluded.updated_at`,
      uuidv7(),
      i.childId,
      i.day,
      i.meal,
      i.nap,
      i.hygiene,
      i.activity,
      i.comment,
      actor.userId,
      ctx.now(),
    );
    ctx.audit(actor, 'note.save', 'child', i.childId, { day: i.day });
  });
  ctx.notify('attendance');
  return noteDto(ctx.db.get<Row>('SELECT n.*, u.full_name AS user_name FROM daily_notes n LEFT JOIN users u ON u.id = n.updated_by WHERE n.child_id = ? AND n.day = ?', i.childId, i.day)!);
}
export function getNote(ctx: AppContext, actor: Actor, childId: string, day: string): DailyNoteDto | null {
  requirePerm(actor, 'child.view');
  loadChild(ctx, actor, childId);
  const r = ctx.db.get<Row>('SELECT n.*, u.full_name AS user_name FROM daily_notes n LEFT JOIN users u ON u.id = n.updated_by WHERE n.child_id = ? AND n.day = ?', childId, day);
  return r ? noteDto(r) : null;
}

const healthDto = (r: Row): HealthDto => ({
  id: r.id,
  day: r.day,
  weightKg: r.weight_g == null ? null : r.weight_g / 1000,
  heightCm: r.height_mm == null ? null : r.height_mm / 10,
  note: r.note,
  by: r.user_name ?? null,
});
export function addHealth(ctx: AppContext, actor: Actor, childId: string, i: z.infer<typeof HealthInput>): HealthDto {
  requirePerm(actor, 'child.care');
  if (i.weightKg == null && i.heightCm == null) throw badRequest('Nhập cân nặng hoặc chiều cao');
  const id = uuidv7();
  ctx.db.tx(() => {
    loadChild(ctx, actor, childId);
    ctx.db.run(
      'INSERT INTO health_records(id, child_id, day, weight_g, height_mm, note, created_by, created_at) VALUES (?,?,?,?,?,?,?,?)',
      id,
      childId,
      i.day,
      i.weightKg == null ? null : Math.round(i.weightKg * 1000),
      i.heightCm == null ? null : Math.round(i.heightCm * 10),
      i.note,
      actor.userId,
      ctx.now(),
    );
    ctx.audit(actor, 'health.add', 'child', childId, i);
  });
  return healthDto(ctx.db.get<Row>('SELECT * FROM health_records WHERE id = ?', id)!);
}
export function deleteHealth(ctx: AppContext, actor: Actor, id: string): void {
  requirePerm(actor, 'child.care');
  const r = ctx.db.get<Row>('SELECT * FROM health_records WHERE id = ? AND deleted_at IS NULL', id);
  if (!r) throw notFound('Lần đo');
  loadChild(ctx, actor, r.child_id);
  ctx.db.run('UPDATE health_records SET deleted_at = ? WHERE id = ?', ctx.now(), id);
  ctx.audit(actor, 'health.delete', 'child', r.child_id, r);
}

const incidentDto = (r: Row): IncidentDto => ({
  id: r.id,
  childId: r.child_id,
  childName: r.child_name ?? '',
  day: r.day,
  time: r.time,
  kind: r.kind,
  description: r.description,
  action: r.action,
  parentInformed: !!r.parent_informed,
  by: r.user_name ?? null,
  createdAt: r.created_at,
});
const INC_SQL = 'SELECT i.*, ch.name AS child_name, u.full_name AS user_name FROM incidents i JOIN children ch ON ch.id = i.child_id LEFT JOIN users u ON u.id = i.created_by';
export function addIncident(ctx: AppContext, actor: Actor, i: z.infer<typeof IncidentInput>): IncidentDto {
  requirePerm(actor, 'child.care');
  const id = uuidv7();
  ctx.db.tx(() => {
    loadChild(ctx, actor, i.childId);
    ctx.db.run(
      'INSERT INTO incidents(id, child_id, day, time, kind, description, action, parent_informed, created_by, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)',
      id,
      i.childId,
      i.day,
      i.time,
      i.kind,
      i.description,
      i.action,
      i.parentInformed ? 1 : 0,
      actor.userId,
      ctx.now(),
    );
    ctx.audit(actor, 'incident.add', 'child', i.childId, i);
  });
  return incidentDto(ctx.db.get<Row>(`${INC_SQL} WHERE i.id = ?`, id)!);
}
/** Sự cố trong khoảng ngày (người quản lý xem toàn trường; giáo viên chỉ lớp mình). */
export function listIncidents(ctx: AppContext, actor: Actor, from: string, to: string): IncidentDto[] {
  requirePerm(actor, 'child.care');
  const scope = classScope(ctx, actor);
  return ctx.db
    .all<Row>(`${INC_SQL} WHERE i.day >= ? AND i.day <= ? AND (? IS NULL OR ch.branch_id = ?) ORDER BY i.day DESC, i.time DESC`, from, to, actor.branchId, actor.branchId)
    .filter((r) => {
      if (!scope) return true;
      const m = ctx.db.get<Row>('SELECT class_id FROM class_members WHERE child_id = ? ORDER BY (to_day IS NULL) DESC, from_day DESC LIMIT 1', r.child_id);
      return !!m && scope.includes(m.class_id);
    })
    .map(incidentDto);
}

// ---------- chi tiết (BR-32: mỗi lần mở hồ sơ ghi nhật ký truy cập)
export function childDetail(ctx: AppContext, actor: Actor, id: string): ChildDetailDto {
  requirePerm(actor, 'child.view');
  const r = loadChild(ctx, actor, id);
  ctx.audit(actor, 'child.view', 'child', id, { code: r.code });
  const fee = roleCan(actor.role, 'fee.view');
  const row = ctx.db.get<Row>(`${CHILD_SQL} WHERE ch.id = ?`, id)!;
  return {
    child: childDto(ctx, row, fee),
    guardians: guardiansOf(ctx, id),
    members: membersOf(ctx, id),
    pauses: ctx.db.all<Row>('SELECT * FROM child_pauses WHERE child_id = ? ORDER BY from_day DESC', id).map((p) => ({ id: p.id, fromDay: p.from_day, untilDay: p.until_day, reason: p.reason })),
    leaves: ctx.db.all<Row>('SELECT l.*, u.full_name AS user_name FROM leaves l LEFT JOIN users u ON u.id = l.created_by WHERE l.child_id = ? ORDER BY l.from_day DESC LIMIT 200', id).map((l) => leaveDto(ctx, l)),
    attendance: attendanceHistory(ctx, id),
    notes: ctx.db.all<Row>('SELECT n.*, u.full_name AS user_name FROM daily_notes n LEFT JOIN users u ON u.id = n.updated_by WHERE n.child_id = ? ORDER BY n.day DESC LIMIT 120', id).map(noteDto),
    health: ctx.db.all<Row>('SELECT h.*, u.full_name AS user_name FROM health_records h LEFT JOIN users u ON u.id = h.created_by WHERE h.child_id = ? AND h.deleted_at IS NULL ORDER BY h.day DESC', id).map(healthDto),
    incidents: ctx.db.all<Row>(`${INC_SQL} WHERE i.child_id = ? ORDER BY i.day DESC, i.time DESC`, id).map(incidentDto),
    charges: fee ? chargesOf(ctx, id) : [],
    payments: fee ? paymentsOf(ctx, id) : [],
    discounts: fee ? discountsOf(ctx, id) : [],
    services: fee ? servicesOf(ctx, id) : [],
    totals: fee ? totalsOf(ctx, id) : null,
  };
}

/** Kiểm quyền xem một trẻ cho các module khác (giáo viên chỉ lớp mình). */
export function assertCanSeeChild(ctx: AppContext, actor: Actor, childId: string): Row {
  if (!roleCan(actor.role, 'child.view') && !roleCan(actor.role, 'fee.view')) throw forbidden();
  return loadChild(ctx, actor, childId);
}
