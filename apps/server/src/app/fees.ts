// SPDX-License-Identifier: GPL-3.0-or-later
// Học phí tháng & công nợ (docs/02-dac-ta.md mục 8: BR-17..29). Công nợ = phải thu − đã thu + đã hoàn.
import type { z } from 'zod';
import {
  buildVietQr,
  monthRange,
  normalizeSearch,
  prevPeriod,
  prorate,
  roleCan,
  schoolDaysBetween,
  type AdjustInput,
  type ChargeDto,
  type ChargeKind,
  type ChildServiceDto,
  type ChildServiceInput,
  type DebtRowDto,
  type DiscountDto,
  type DiscountInput,
  type FeeNoticeDto,
  type MonthlyInput,
  type PaymentDto,
  type ReceiptInput,
  type RefundInput,
  type VoidInput,
} from '@preschool/shared';
import type { Actor, AppContext } from '../core/context.ts';
import type { Row } from '../db/database.ts';
import { badRequest, conflict, forbidden, notFound } from '../core/errors.ts';
import { compactDay, nextCode } from '../core/codes.ts';
import { uuidv7 } from '../core/ids.ts';
import { requirePerm } from './perm.ts';
import { getShop, shopDay } from './shop.ts';
import { getPolicy } from './policy.ts';
import { assertBranch } from './scope.ts';
import { refundableDays } from './attendance.ts';

// ---------- khoản phải thu
export interface NewCharge {
  childId: string;
  classId?: string | null;
  kind: ChargeKind;
  period: string | null;
  qty?: number;
  unitPrice?: number;
  amount: number;
  discount?: number;
  discountReason?: string;
  note: string;
  days?: string[];
  refType?: string | null;
  refId?: string | null;
}
export function addCharge(ctx: AppContext, actor: Actor, c: NewCharge): string {
  const id = uuidv7();
  const discount = c.discount ?? 0;
  ctx.db.run(
    `INSERT INTO fee_charges(id, child_id, class_id, kind, period, qty, unit_price, amount, discount, discount_reason, net, note, days_json, ref_type, ref_id, day, status, created_by, created_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,'open',?,?)`,
    id,
    c.childId,
    c.classId ?? null,
    c.kind,
    c.period,
    c.qty ?? 0,
    c.unitPrice ?? 0,
    c.amount,
    discount,
    c.discountReason ?? '',
    c.amount - discount,
    c.note,
    JSON.stringify(c.days ?? []),
    c.refType ?? null,
    c.refId ?? null,
    shopDay(ctx),
    actor.userId,
    ctx.now(),
  );
  const { days: _d, ...meta } = c;
  ctx.audit(actor, 'charge.create', 'fee_charge', id, meta);
  return id;
}
const hasCharge = (ctx: AppContext, childId: string, period: string, kind: ChargeKind, refId: string): boolean =>
  !!ctx.db.get("SELECT 1 FROM fee_charges WHERE child_id = ? AND period = ? AND kind = ? AND ref_id = ? AND status = 'open'", childId, period, kind, refId);

const CHARGE_SQL = `SELECT f.*, c.name AS class_name, u.full_name AS user_name FROM fee_charges f
  LEFT JOIN classes c ON c.id = f.class_id LEFT JOIN users u ON u.id = f.created_by`;
export function chargeDto(r: Row): ChargeDto {
  return {
    id: r.id,
    childId: r.child_id,
    className: r.class_name ?? null,
    kind: r.kind,
    period: r.period,
    qty: r.qty,
    unitPrice: r.unit_price,
    amount: r.amount,
    discount: r.discount,
    discountReason: r.discount_reason,
    net: r.net,
    note: r.note,
    day: r.day,
    status: r.status,
    voidReason: r.void_reason,
    createdBy: r.user_name ?? null,
    createdAt: r.created_at,
  };
}
export const chargesOf = (ctx: AppContext, childId: string): ChargeDto[] => ctx.db.all<Row>(`${CHARGE_SQL} WHERE f.child_id = ? ORDER BY f.period DESC, f.created_at DESC`, childId).map(chargeDto);

function loadChildRow(ctx: AppContext, actor: Actor, id: string): Row {
  const s = ctx.db.get<Row>('SELECT * FROM children WHERE id = ?', id);
  if (!s) throw notFound('Trẻ');
  assertBranch(actor, s.branch_id);
  return s;
}

// ---------- miễn giảm (BR-20, BR-21)
const discountDto = (r: Row): DiscountDto => ({
  id: r.id,
  childId: r.child_id,
  kind: r.kind,
  value: r.value,
  reason: r.reason,
  fromPeriod: r.from_period,
  toPeriod: r.to_period,
  status: r.status,
  createdBy: r.user_name ?? null,
  createdAt: r.created_at,
});
export const discountsOf = (ctx: AppContext, childId: string): DiscountDto[] =>
  ctx.db.all<Row>('SELECT d.*, u.full_name AS user_name FROM child_discounts d LEFT JOIN users u ON u.id = d.created_by WHERE d.child_id = ? ORDER BY d.created_at DESC', childId).map(discountDto);

export function addDiscount(ctx: AppContext, actor: Actor, i: z.infer<typeof DiscountInput>): DiscountDto {
  requirePerm(actor, 'fee.collect');
  const id = uuidv7();
  ctx.db.tx(() => {
    loadChildRow(ctx, actor, i.childId);
    const max = getPolicy(ctx).maxDiscountPercent;
    let pct = i.value;
    if (i.kind === 'amount') {
      const c = ctx.db.get<Row>('SELECT c.tuition FROM class_members m JOIN classes c ON c.id = m.class_id WHERE m.child_id = ? ORDER BY (m.to_day IS NULL) DESC, m.from_day DESC LIMIT 1', i.childId);
      pct = c?.tuition ? (i.value * 100) / (c.tuition as number) : 100;
    }
    if (pct > max && !roleCan(actor.role, 'fee.discount_any')) throw forbidden(`Miễn giảm quá ${max}% học phí cần quản lý duyệt`);
    ctx.db.run(
      'INSERT INTO child_discounts(id, child_id, kind, value, reason, from_period, to_period, status, created_by, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)',
      id,
      i.childId,
      i.kind,
      i.value,
      i.reason,
      i.fromPeriod,
      i.toPeriod,
      'open',
      actor.userId,
      ctx.now(),
    );
    ctx.audit(actor, 'discount.add', 'child', i.childId, i);
  });
  ctx.notify('fees');
  return discountsOf(ctx, i.childId).find((d) => d.id === id)!;
}
export function voidDiscount(ctx: AppContext, actor: Actor, id: string, i: z.infer<typeof VoidInput>): void {
  requirePerm(actor, 'fee.void');
  ctx.db.tx(() => {
    const d = ctx.db.get<Row>("SELECT * FROM child_discounts WHERE id = ? AND status = 'open'", id);
    if (!d) throw notFound('Miễn giảm');
    loadChildRow(ctx, actor, d.child_id);
    ctx.db.run("UPDATE child_discounts SET status='void', voided_by=?, voided_at=?, void_reason=? WHERE id=?", actor.userId, ctx.now(), i.reason, id);
    ctx.audit(actor, 'discount.void', 'child', d.child_id, { before: d, reason: i.reason });
  });
  ctx.notify('fees');
}
function discountFor(ctx: AppContext, childId: string, period: string, amount: number): { discount: number; reason: string } {
  const d = ctx.db.get<Row>(
    "SELECT * FROM child_discounts WHERE child_id = ? AND status = 'open' AND from_period <= ? AND (to_period = '' OR to_period >= ?) ORDER BY created_at DESC LIMIT 1",
    childId,
    period,
    period,
  );
  if (!d) return { discount: 0, reason: '' };
  const v = d.kind === 'percent' ? Math.round((amount * (d.value as number)) / 100) : Math.min(d.value as number, amount);
  return { discount: v, reason: d.reason };
}

// ---------- phụ phí đăng ký riêng (xe, ngoại khóa)
export const servicesOf = (ctx: AppContext, childId: string): ChildServiceDto[] =>
  ctx.db
    .all<Row>('SELECT x.*, s.name, s.kind, s.amount, s.cycle FROM child_services x JOIN services s ON s.id = x.service_id WHERE x.child_id = ? AND x.deleted_at IS NULL ORDER BY x.from_period DESC', childId)
    .map((r) => ({ id: r.id, serviceId: r.service_id, name: r.name, kind: r.kind, amount: r.amount, cycle: r.cycle, fromPeriod: r.from_period, toPeriod: r.to_period }));
export function addChildService(ctx: AppContext, actor: Actor, childId: string, i: z.infer<typeof ChildServiceInput>): ChildServiceDto[] {
  requirePerm(actor, 'fee.collect');
  ctx.db.tx(() => {
    loadChildRow(ctx, actor, childId);
    const s = ctx.db.get<Row>('SELECT * FROM services WHERE id = ? AND active = 1', i.serviceId);
    if (!s) throw notFound('Khoản phí');
    if (s.apply_all) throw badRequest('Khoản này đã áp cho mọi trẻ');
    if (ctx.db.get("SELECT 1 FROM child_services WHERE child_id = ? AND service_id = ? AND deleted_at IS NULL AND (to_period = '' OR to_period >= ?)", childId, i.serviceId, i.fromPeriod))
      throw conflict('ALREADY_SUBSCRIBED', 'Trẻ đã đăng ký khoản này');
    ctx.db.run('INSERT INTO child_services(id, child_id, service_id, from_period, to_period, created_by, created_at) VALUES (?,?,?,?,?,?,?)', uuidv7(), childId, i.serviceId, i.fromPeriod, i.toPeriod, actor.userId, ctx.now());
    ctx.audit(actor, 'service.subscribe', 'child', childId, i);
  });
  ctx.notify('fees');
  return servicesOf(ctx, childId);
}
export function removeChildService(ctx: AppContext, actor: Actor, id: string): void {
  requirePerm(actor, 'fee.collect');
  const r = ctx.db.get<Row>('SELECT * FROM child_services WHERE id = ? AND deleted_at IS NULL', id);
  if (!r) throw notFound('Đăng ký');
  loadChildRow(ctx, actor, r.child_id);
  ctx.db.run('UPDATE child_services SET deleted_at = ? WHERE id = ?', ctx.now(), id);
  ctx.audit(actor, 'service.unsubscribe', 'child', r.child_id, r);
  ctx.notify('fees');
}

// ---------- lập phí tháng (BR-17) + quyết toán tháng trước (BR-18, BR-19)
/**
 * Quyết toán một khoản học phí / tiền ăn đã lập trước: hoàn tiền ăn ngày nghỉ có báo kịp giờ chốt và ngày bảo lưu;
 * giảm trừ học phí ngày bảo lưu (100%) và ngày nghỉ có báo theo chính sách. Chỉ xét ngày trước `beforeDay` nếu có.
 */
function settle(ctx: AppContext, actor: Actor, ch: Row, period: string, beforeDay?: string): number {
  const kind: ChargeKind = ch.kind === 'meal' ? 'meal_refund' : 'tuition_refund';
  if (hasCharge(ctx, ch.child_id, period, kind, ch.id)) return 0;
  if (ctx.db.get("SELECT 1 FROM fee_charges WHERE ref_id = ? AND kind = ? AND status = 'open'", ch.id, kind)) return 0;
  const days = (JSON.parse(ch.days_json) as string[]).filter((d) => !beforeDay || d < beforeDay);
  const { pause, notice } = refundableDays(ctx, ch.child_id, days);
  let amount = 0;
  let qty = 0;
  let note = '';
  if (ch.kind === 'meal') {
    qty = pause.length + notice.length;
    amount = qty * ch.unit_price;
    note = `${ch.period}: ${notice.length} ngày nghỉ có báo, ${pause.length} ngày bảo lưu`;
  } else {
    const p = getPolicy(ctx);
    const deductLeave = p.leaveDeductMinDays > 0 && notice.length >= p.leaveDeductMinDays;
    qty = pause.length + (deductLeave ? notice.length : 0);
    amount = prorate(ch.net, pause.length, ch.qty) + (deductLeave ? Math.round((prorate(ch.net, notice.length, ch.qty) * p.leaveDeductPercent) / 100) : 0);
    note = `${ch.period}: ${pause.length} ngày bảo lưu${deductLeave ? `, ${notice.length} ngày nghỉ × ${p.leaveDeductPercent}%` : ''}`;
  }
  if (amount <= 0) return 0;
  addCharge(ctx, actor, { childId: ch.child_id, classId: ch.class_id, kind, period, qty, unitPrice: ch.unit_price, amount: -amount, note, refType: 'charge', refId: ch.id });
  return amount;
}

export function generateMonthly(ctx: AppContext, actor: Actor, i: z.infer<typeof MonthlyInput>): { created: number; total: number; children: number } {
  requirePerm(actor, 'fee.collect');
  const p = getPolicy(ctx);
  const [from, to] = monthRange(i.period);
  const monthDays = schoolDaysBetween(from, to, p);
  const prev = prevPeriod(i.period);
  let created = 0;
  let total = 0;
  const kids = new Set<string>();
  const count = (id: string) => {
    created++;
    total += ctx.db.get<Row>('SELECT net FROM fee_charges WHERE id = ?', id)!.net as number;
  };
  ctx.db.tx(() => {
    const members = ctx.db.all<Row>(
      `SELECT m.*, c.tuition, c.meal_price, c.name AS class_name FROM class_members m JOIN classes c ON c.id = m.class_id
       WHERE m.from_day <= ? AND (m.to_day IS NULL OR m.to_day >= ?) AND (? IS NULL OR c.branch_id = ?) AND (? IS NULL OR c.id = ?) ORDER BY m.child_id, m.from_day`,
      to,
      from,
      actor.branchId,
      actor.branchId,
      i.classId,
      i.classId,
    );
    const daysOf = new Map<string, number>();
    for (const m of members) {
      const pauses = ctx.db.all<Row>('SELECT from_day, until_day FROM child_pauses WHERE child_id = ?', m.child_id);
      const days = monthDays.filter((d) => d >= m.from_day && (!m.to_day || d <= m.to_day) && !pauses.some((x) => x.from_day <= d && x.until_day >= d));
      daysOf.set(m.child_id, (daysOf.get(m.child_id) ?? 0) + days.length);
      if (!days.length) continue;
      kids.add(m.child_id);
      if (!hasCharge(ctx, m.child_id, i.period, 'tuition', m.id) && m.tuition > 0) {
        const amount = prorate(m.tuition, days.length, monthDays.length);
        const d = discountFor(ctx, m.child_id, i.period, amount);
        count(
          addCharge(ctx, actor, {
            childId: m.child_id,
            classId: m.class_id,
            kind: 'tuition',
            period: i.period,
            qty: days.length,
            unitPrice: m.tuition,
            amount,
            discount: d.discount,
            discountReason: d.reason,
            note: `${m.class_name} ${days.length}/${monthDays.length} ngày`,
            days,
            refType: 'member',
            refId: m.id,
          }),
        );
      }
      if (!hasCharge(ctx, m.child_id, i.period, 'meal', m.id) && m.meal_price > 0)
        count(
          addCharge(ctx, actor, {
            childId: m.child_id,
            classId: m.class_id,
            kind: 'meal',
            period: i.period,
            qty: days.length,
            unitPrice: m.meal_price,
            amount: days.length * m.meal_price,
            note: `${days.length} ngày × ${Number(m.meal_price).toLocaleString('vi-VN')}`,
            days,
            refType: 'member',
            refId: m.id,
          }),
        );
    }
    for (const childId of kids) {
      const cls = members.filter((m) => m.child_id === childId).at(-1)!.class_id as string;
      // Phụ phí: khoản áp mọi trẻ + khoản trẻ đăng ký
      const svc = [
        ...ctx.db.all<Row>("SELECT * FROM services WHERE active = 1 AND apply_all = 1 AND cycle = 'month'"),
        ...ctx.db.all<Row>(
          `SELECT s.* FROM child_services x JOIN services s ON s.id = x.service_id WHERE x.child_id = ? AND x.deleted_at IS NULL AND x.from_period <= ? AND (x.to_period = '' OR x.to_period >= ?)
           AND (s.cycle = 'month' OR x.from_period = ?)`,
          childId,
          i.period,
          i.period,
          i.period,
        ),
      ];
      for (const s of svc) {
        if (!s.amount || hasCharge(ctx, childId, i.period, 'service', s.id)) continue;
        count(addCharge(ctx, actor, { childId, classId: cls, kind: 'service', period: i.period, qty: 1, unitPrice: s.amount, amount: s.amount, note: s.name, refType: 'service', refId: s.id }));
      }
    }
    // Quyết toán tháng trước cho trẻ còn học (trẻ thôi học đã quyết toán lúc thôi học)
    const prevCharges = ctx.db.all<Row>(
      `SELECT f.* FROM fee_charges f JOIN children ch ON ch.id = f.child_id LEFT JOIN classes c ON c.id = f.class_id
       WHERE f.period = ? AND f.kind IN ('tuition','meal') AND f.status = 'open' AND ch.status IN ('active','reserved')
         AND (? IS NULL OR c.branch_id = ?) AND (? IS NULL OR f.class_id = ?)`,
      prev,
      actor.branchId,
      actor.branchId,
      i.classId,
      i.classId,
    );
    for (const ch of prevCharges) {
      const amt = settle(ctx, actor, ch, i.period);
      if (amt) {
        created++;
        total -= amt;
        kids.add(ch.child_id);
      }
    }
    ctx.audit(actor, 'fee.monthly', 'fee_charge', null, { ...i, created, total });
  });
  ctx.notify('fees');
  return { created, total, children: kids.size };
}

/** BR-22: thôi học từ ngày `day`: quyết toán phần trước ngày đó, ghi có học phí (× tỷ lệ hoàn) và tiền ăn những ngày còn lại. */
export function withdrawCredit(ctx: AppContext, actor: Actor, childId: string, day: string, graduate: boolean): number {
  const pct = getPolicy(ctx).refundPercent;
  const period = day.slice(0, 7);
  let sum = 0;
  for (const ch of ctx.db.all<Row>("SELECT * FROM fee_charges WHERE child_id = ? AND kind IN ('tuition','meal') AND status = 'open'", childId)) {
    const days = JSON.parse(ch.days_json) as string[];
    const after = days.filter((d) => d >= day).length;
    sum += settle(ctx, actor, ch, period, day);
    if (!after || ctx.db.get("SELECT 1 FROM fee_charges WHERE ref_id = ? AND kind = 'credit' AND status = 'open'", ch.id)) continue;
    const amount = ch.kind === 'meal' ? after * ch.unit_price : Math.round((prorate(ch.net, after, ch.qty) * pct) / 100);
    if (amount <= 0) continue;
    addCharge(ctx, actor, {
      childId,
      classId: ch.class_id,
      kind: 'credit',
      period,
      qty: after,
      unitPrice: ch.unit_price,
      amount: -amount,
      note: `${graduate ? 'Ra trường' : 'Thôi học'} từ ${day}: ${ch.kind === 'meal' ? 'tiền ăn' : `học phí × ${pct}%`} ${after} ngày`,
      refType: 'withdraw',
      refId: ch.id,
    });
    sum += amount;
  }
  return sum;
}

/** BR-26: khoản điều chỉnh tăng / giảm, có lý do. */
export function adjust(ctx: AppContext, actor: Actor, i: z.infer<typeof AdjustInput>): ChargeDto {
  requirePerm(actor, 'fee.void');
  let id = '';
  ctx.db.tx(() => {
    loadChildRow(ctx, actor, i.childId);
    id = addCharge(ctx, actor, { childId: i.childId, kind: 'adjust', period: shopDay(ctx).slice(0, 7), amount: i.amount, note: i.reason });
  });
  ctx.notify('fees');
  return chargeDto(ctx.db.get<Row>(`${CHARGE_SQL} WHERE f.id = ?`, id)!);
}

/** BR-28: khoản phải thu sai thì hủy có lý do (rồi lập lại). */
export function voidCharge(ctx: AppContext, actor: Actor, id: string, i: z.infer<typeof VoidInput>): ChargeDto {
  requirePerm(actor, 'fee.void');
  ctx.db.tx(() => {
    const c = ctx.db.get<Row>('SELECT * FROM fee_charges WHERE id = ?', id);
    if (!c) throw notFound('Khoản phải thu');
    loadChildRow(ctx, actor, c.child_id);
    if (c.status !== 'open') throw conflict('ALREADY_VOID', 'Khoản này đã hủy');
    if (ctx.db.get("SELECT 1 FROM fee_charges WHERE ref_type IN ('charge','withdraw') AND ref_id = ? AND status = 'open'", id)) throw conflict('HAS_SETTLEMENT', 'Khoản này đã quyết toán / ghi có, hủy khoản hoàn trước');
    ctx.db.run("UPDATE fee_charges SET status='void', voided_by=?, voided_at=?, void_reason=? WHERE id=?", actor.userId, ctx.now(), i.reason, id);
    const { days_json: _d, ...before } = c;
    ctx.audit(actor, 'charge.void', 'fee_charge', id, { before, reason: i.reason });
  });
  ctx.notify('fees');
  return chargeDto(ctx.db.get<Row>(`${CHARGE_SQL} WHERE f.id = ?`, id)!);
}

// ---------- công nợ
export function totalsOf(ctx: AppContext, childId: string): { charged: number; paid: number; refunded: number; balance: number } {
  const charged = ctx.db.get<Row>("SELECT COALESCE(SUM(net),0) AS s FROM fee_charges WHERE child_id = ? AND status = 'open'", childId)!.s as number;
  const pay = (k: string) => ctx.db.get<Row>("SELECT COALESCE(SUM(amount),0) AS s FROM fee_payments WHERE child_id = ? AND status = 'done' AND kind = ?", childId, k)!.s as number;
  const paid = pay('receipt');
  const refunded = pay('refund');
  return { charged, paid, refunded, balance: charged - paid + refunded };
}

const PARENT = (col: string) => `(SELECT g.${col} FROM guardians g WHERE g.child_id = ch.id AND g.active = 1 ORDER BY g.is_primary DESC, g.created_at LIMIT 1)`;
const CLASS_NAME = `(SELECT c.name FROM class_members m JOIN classes c ON c.id = m.class_id WHERE m.child_id = ch.id ORDER BY (m.to_day IS NULL) DESC, m.from_day DESC LIMIT 1)`;
const BAL_SQL = `SELECT ch.id, ch.code, ch.name, ch.search_text, ${CLASS_NAME} AS class_name, ${PARENT('name')} AS parent_name, ${PARENT('phone')} AS parent_phone,
  (SELECT COALESCE(SUM(net),0) FROM fee_charges f WHERE f.child_id = ch.id AND f.status = 'open') AS charged,
  (SELECT COALESCE(SUM(amount),0) FROM fee_payments p WHERE p.child_id = ch.id AND p.status = 'done' AND p.kind = 'receipt') AS paid,
  (SELECT COALESCE(SUM(amount),0) FROM fee_payments p WHERE p.child_id = ch.id AND p.status = 'done' AND p.kind = 'refund') AS refunded
  FROM children ch`;

/** BR-26: công nợ từng trẻ. Kế toán xem được tên, lớp, phụ huynh — không xem hồ sơ (BR-30). */
export function listDebts(ctx: AppContext, actor: Actor, q: { q?: string; all?: boolean }): DebtRowDto[] {
  requirePerm(actor, 'fee.view');
  const needle = normalizeSearch(q.q ?? '');
  return ctx.db
    .all<Row>(`${BAL_SQL} WHERE (? IS NULL OR ch.branch_id = ? OR ch.branch_id IS NULL)`, actor.branchId, actor.branchId)
    .map((r) => ({
      childId: r.id,
      code: r.code,
      name: r.name,
      className: r.class_name ?? null,
      parentName: r.parent_name ?? '',
      parentPhone: r.parent_phone ?? '',
      charged: r.charged,
      paid: r.paid,
      refunded: r.refunded,
      balance: r.charged - r.paid + r.refunded,
      st: r.search_text as string,
    }))
    .filter((r) => (q.all ? r.charged || r.paid : r.balance !== 0) && (!needle || r.st.includes(needle)))
    .sort((a, b) => b.balance - a.balance)
    .map(({ st: _st, ...r }) => r);
}

/** Khoản phải thu, phiếu thu của một trẻ cho màn học phí (kế toán không mở hồ sơ trẻ). */
export function childFees(ctx: AppContext, actor: Actor, childId: string) {
  requirePerm(actor, 'fee.view');
  const r = loadChildRow(ctx, actor, childId);
  const row = ctx.db.get<Row>(`${BAL_SQL} WHERE ch.id = ?`, childId)!;
  return {
    child: { id: r.id, code: r.code, name: r.name, className: row.class_name ?? null, parentName: row.parent_name ?? '', parentPhone: row.parent_phone ?? '', status: r.status },
    charges: chargesOf(ctx, childId),
    payments: paymentsOf(ctx, childId),
    discounts: discountsOf(ctx, childId),
    services: servicesOf(ctx, childId),
    totals: totalsOf(ctx, childId),
  };
}

/** BR-25: phiếu báo phí tháng: nợ cũ (đã trừ mọi khoản đã thu) + các khoản kỳ này = phải nộp. */
export function feeNotice(ctx: AppContext, actor: Actor, childId: string, period: string): FeeNoticeDto {
  requirePerm(actor, 'fee.view');
  const r = loadChildRow(ctx, actor, childId);
  const row = ctx.db.get<Row>(`${BAL_SQL} WHERE ch.id = ?`, childId)!;
  const lines = ctx.db.all<Row>(`${CHARGE_SQL} WHERE f.child_id = ? AND f.period = ? AND f.status = 'open' ORDER BY CASE f.kind WHEN 'tuition' THEN 1 WHEN 'meal' THEN 2 WHEN 'service' THEN 3 WHEN 'late' THEN 4 ELSE 5 END, f.created_at`, childId, period).map(chargeDto);
  const periodTotal = lines.reduce((a, l) => a + l.net, 0);
  const before = ctx.db.get<Row>("SELECT COALESCE(SUM(net),0) AS s FROM fee_charges WHERE child_id = ? AND status = 'open' AND (period IS NULL OR period < ?)", childId, period)!.s as number;
  const t = totalsOf(ctx, childId);
  const previousBalance = before - t.paid + t.refunded;
  const shop = getShop(ctx);
  const totalDue = Math.max(0, previousBalance + periodTotal);
  const content = `${r.code} HP ${period.replace('-', '')}`;
  return {
    period,
    child: { id: r.id, code: r.code, name: r.name, className: row.class_name ?? null, parentName: row.parent_name ?? '', parentPhone: row.parent_phone ?? '' },
    lines,
    previousBalance,
    periodTotal,
    totalDue,
    schoolName: shop.name,
    schoolAddress: shop.address,
    schoolPhone: shop.phone,
    qrPayload: shop.bankBin && shop.bankAccountNo && totalDue > 0 ? buildVietQr({ bankBin: shop.bankBin, accountNo: shop.bankAccountNo, amountMinor: totalDue, content }) : null,
    bankAccountNo: shop.bankAccountNo,
    bankAccountName: shop.bankAccountName,
    transferContent: content,
  };
}

/** Danh sách trẻ có khoản trong kỳ (in phiếu báo phí hàng loạt). */
export function noticeList(ctx: AppContext, actor: Actor, period: string, classId: string | null): { childId: string; code: string; name: string; className: string | null; periodTotal: number }[] {
  requirePerm(actor, 'fee.view');
  return ctx.db
    .all<Row>(
      `SELECT ch.id, ch.code, ch.name, ${CLASS_NAME} AS class_name, SUM(f.net) AS total FROM fee_charges f JOIN children ch ON ch.id = f.child_id
       WHERE f.period = ? AND f.status = 'open' AND (? IS NULL OR ch.branch_id = ?) AND (? IS NULL OR f.class_id = ?) GROUP BY ch.id ORDER BY class_name, ch.name COLLATE NOCASE`,
      period,
      actor.branchId,
      actor.branchId,
      classId,
      classId,
    )
    .map((r) => ({ childId: r.id, code: r.code, name: r.name, className: r.class_name ?? null, periodTotal: r.total }));
}

// ---------- phiếu thu / phiếu hoàn
const PAY_SQL = `SELECT p.*, ch.name AS child_name, ch.code AS child_code, u.full_name AS user_name FROM fee_payments p
  JOIN children ch ON ch.id = p.child_id LEFT JOIN users u ON u.id = p.created_by`;
export function paymentDto(r: Row): PaymentDto {
  return {
    id: r.id,
    code: r.code,
    childId: r.child_id,
    childName: r.child_name,
    childCode: r.child_code,
    kind: r.kind,
    day: r.day,
    method: r.method,
    amount: r.amount,
    note: r.note,
    status: r.status,
    voidReason: r.void_reason,
    createdBy: r.user_name ?? null,
    createdAt: r.created_at,
  };
}
export const getPayment = (ctx: AppContext, id: string): PaymentDto => paymentDto(ctx.db.get<Row>(`${PAY_SQL} WHERE p.id = ?`, id)!);
export const paymentsOf = (ctx: AppContext, childId: string): PaymentDto[] => ctx.db.all<Row>(`${PAY_SQL} WHERE p.child_id = ? ORDER BY p.created_at DESC`, childId).map(paymentDto);

export function readPayment(ctx: AppContext, actor: Actor, id: string): PaymentDto {
  requirePerm(actor, 'fee.view');
  const r = ctx.db.get<Row>(`${PAY_SQL} WHERE p.id = ? AND (? IS NULL OR ch.branch_id = ? OR ch.branch_id IS NULL)`, id, actor.branchId, actor.branchId);
  if (!r) throw notFound();
  return paymentDto(r);
}

export function listPayments(ctx: AppContext, actor: Actor, from: string, to: string): PaymentDto[] {
  requirePerm(actor, 'fee.view');
  return ctx.db
    .all<Row>(`${PAY_SQL} WHERE p.day >= ? AND p.day <= ? AND (? IS NULL OR ch.branch_id = ? OR ch.branch_id IS NULL) ORDER BY p.created_at DESC LIMIT 2000`, from, to, actor.branchId, actor.branchId)
    .map(paymentDto);
}

function insertPayment(ctx: AppContext, actor: Actor, kind: 'receipt' | 'refund', p: { clientKey: string; childId: string; amount: number; method: string; note: string }): string {
  const day = shopDay(ctx);
  const id = uuidv7();
  const code = nextCode(ctx.db, 'fee_payments', `${kind === 'receipt' ? 'PT' : 'PC'}${compactDay(day)}`, 3);
  ctx.db.run(
    `INSERT INTO fee_payments(id, code, child_id, kind, day, method, amount, note, client_key, status, created_by, created_at) VALUES (?,?,?,?,?,?,?,?,?,'done',?,?)`,
    id,
    code,
    p.childId,
    kind,
    day,
    p.method,
    p.amount,
    p.note,
    p.clientKey,
    actor.userId,
    ctx.now(),
  );
  ctx.audit(actor, `payment.${kind}`, 'fee_payment', id, { ...p, code });
  return id;
}

/** BR-26: thu từng phần bất kỳ số tiền; BR-27: cùng client_key không thu hai lần. */
export function createReceipt(ctx: AppContext, actor: Actor, i: z.infer<typeof ReceiptInput>): PaymentDto {
  requirePerm(actor, 'fee.collect');
  const dup = ctx.db.get<Row>('SELECT id FROM fee_payments WHERE client_key = ?', i.clientKey);
  if (dup) return getPayment(ctx, dup.id);
  let id = '';
  ctx.db.tx(() => {
    loadChildRow(ctx, actor, i.childId);
    id = insertPayment(ctx, actor, 'receipt', i);
  });
  ctx.notify('fees');
  return getPayment(ctx, id);
}

/** BR-29: chỉ hoàn khi trẻ đang dư tiền, không vượt số dư. */
export function createRefund(ctx: AppContext, actor: Actor, i: z.infer<typeof RefundInput>): PaymentDto {
  requirePerm(actor, 'fee.refund');
  const dup = ctx.db.get<Row>('SELECT id FROM fee_payments WHERE client_key = ?', i.clientKey);
  if (dup) return getPayment(ctx, dup.id);
  let id = '';
  ctx.db.tx(() => {
    loadChildRow(ctx, actor, i.childId);
    const credit = -totalsOf(ctx, i.childId).balance;
    if (credit <= 0) throw conflict('NO_CREDIT', 'Trẻ không có tiền dư để hoàn');
    if (i.amount > credit) throw conflict('OVER_CREDIT', `Chỉ hoàn tối đa số tiền dư ${credit}`);
    id = insertPayment(ctx, actor, 'refund', { clientKey: i.clientKey, childId: i.childId, amount: i.amount, method: i.method, note: i.reason });
  });
  ctx.notify('fees');
  return getPayment(ctx, id);
}

/** BR-28: phiếu không sửa; hủy cần lý do và chỉ khi ngày đó chưa kiểm két. */
export function voidPayment(ctx: AppContext, actor: Actor, id: string, i: z.infer<typeof VoidInput>): PaymentDto {
  requirePerm(actor, 'fee.void');
  ctx.db.tx(() => {
    const p = ctx.db.get<Row>('SELECT * FROM fee_payments WHERE id = ?', id);
    if (!p) throw notFound('Phiếu');
    loadChildRow(ctx, actor, p.child_id);
    if (p.status !== 'done') throw conflict('ALREADY_VOID', 'Phiếu đã hủy');
    if (ctx.db.get('SELECT 1 FROM cash_counts WHERE day = ?', p.day)) throw conflict('DAY_CLOSED', `Ngày ${p.day} đã kiểm két, điều chỉnh bằng phiếu hoàn hoặc khoản điều chỉnh`);
    ctx.db.run("UPDATE fee_payments SET status='void', voided_by=?, voided_at=?, void_reason=? WHERE id=?", actor.userId, ctx.now(), i.reason, id);
    ctx.audit(actor, 'payment.void', 'fee_payment', id, { before: p, reason: i.reason });
  });
  ctx.notify('fees');
  return getPayment(ctx, id);
}
