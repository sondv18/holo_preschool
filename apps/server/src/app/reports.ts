// SPDX-License-Identifier: GPL-3.0-or-later
// Báo cáo theo khoảng ngày: sĩ số, chuyên cần, suất ăn, đón muộn, thu phí, công nợ; xuất Excel (docs/02-dac-ta.md mục 12).
import ExcelJS from 'exceljs';
import {
  AGE_GROUP_LABELS,
  CHARGE_KIND_LABELS,
  CHILD_STATUS_LABELS,
  FOOD_CATEGORY,
  GENDER_LABELS,
  PAY_METHODS,
  PAY_METHOD_LABELS,
  schoolDaysBetween,
  translate,
  type AgeGroup,
  type ChargeKind,
  type Lang,
  type PayMethod,
  type ReportDto,
} from '@preschool/shared';
import type { Actor, AppContext } from '../core/context.ts';
import type { Row } from '../db/database.ts';
import { requirePerm } from './perm.ts';
import { payroll } from './payroll.ts';
import { getShop, shopDay } from './shop.ts';
import { getPolicy } from './policy.ts';
import { listDebts } from './fees.ts';
import { listChildren } from './children.ts';
import { dayState } from './attendance.ts';

export function report(ctx: AppContext, actor: Actor, from: string, to: string): ReportDto {
  requirePerm(actor, 'report.view');
  const br = actor.branchId;
  const one = (sql: string, ...p: (string | number | null)[]) => ctx.db.get<Row>(sql, ...p)!;
  const all = (sql: string, ...p: (string | number | null)[]) => ctx.db.all<Row>(sql, ...p);
  const inBranch = '(? IS NULL OR ch.branch_id = ?)';
  const today = shopDay(ctx);
  const policy = getPolicy(ctx);
  const enrolled = one(`SELECT COUNT(*) AS n FROM children ch WHERE ch.status = 'active' AND ${inBranch}`, br, br).n as number;
  const reserved = one(`SELECT COUNT(*) AS n FROM children ch WHERE ch.status = 'reserved' AND ${inBranch}`, br, br).n as number;
  const newChildren = one(
    `SELECT COUNT(*) AS n FROM (SELECT m.child_id, MIN(m.from_day) AS d FROM class_members m JOIN children ch ON ch.id = m.child_id WHERE ${inBranch} GROUP BY m.child_id) WHERE d >= ? AND d <= ?`,
    br,
    br,
    from,
    to,
  ).n as number;
  const withdrawals = one(`SELECT COUNT(*) AS n FROM children ch WHERE ch.status IN ('withdrawn','graduated') AND ch.end_day >= ? AND ch.end_day <= ? AND ${inBranch}`, from, to, br, br).n as number;
  const transfers = one(`SELECT COUNT(*) AS n FROM class_members m JOIN children ch ON ch.id = m.child_id WHERE m.end_reason LIKE 'Chuyển lớp:%' AND m.to_day >= ? AND m.to_day <= ? AND ${inBranch}`, from, to, br, br)
    .n as number;

  // Chuyên cần: mỗi trẻ × mỗi ngày học (đến hôm nay) thuộc lớp, không bảo lưu
  const days = schoolDaysBetween(from, to < today ? to : today, policy);
  const att = { childDays: 0, present: 0, notice: 0, absent: 0, rate: 0 };
  const classes: ReportDto['classes'] = [];
  for (const c of all('SELECT * FROM classes c WHERE (? IS NULL OR c.branch_id = ?) ORDER BY c.code COLLATE NOCASE', br, br)) {
    const members = all('SELECT * FROM class_members WHERE class_id = ? AND from_day <= ? AND (to_day IS NULL OR to_day >= ?)', c.id, to, from);
    const row = { classId: c.id as string, code: c.code as string, name: c.name as string, ageGroup: c.age_group as string, enrolled: 0, capacity: c.capacity as number, present: 0, childDays: 0, attendanceRate: 0 };
    row.enrolled = members.filter((m) => !m.to_day).length;
    for (const m of members) {
      const pauses = all('SELECT from_day, until_day FROM child_pauses WHERE child_id = ?', m.child_id);
      const atts = new Map(all('SELECT * FROM attendance WHERE child_id = ? AND day >= ? AND day <= ?', m.child_id, from, to).map((a) => [a.day as string, a]));
      for (const d of days) {
        if (d < m.from_day || (m.to_day && d > m.to_day) || pauses.some((p) => p.from_day <= d && p.until_day >= d)) continue;
        const st = dayState(ctx, m.child_id, d, atts.get(d), today).state;
        row.childDays++;
        att.childDays++;
        if (st === 'present' || st === 'out') {
          row.present++;
          att.present++;
        } else if (st === 'notice') att.notice++;
        else att.absent++;
      }
    }
    if (!row.childDays && !c.active) continue;
    row.attendanceRate = row.childDays ? Math.round((row.present * 1000) / row.childDays) / 10 : 0;
    classes.push(row);
  }
  att.rate = att.childDays ? Math.round((att.present * 1000) / att.childDays) / 10 : 0;

  // Khoản phải thu theo kỳ tháng trong khoảng (kỳ của ngày đầu đến kỳ của ngày cuối)
  const pf = from.slice(0, 7);
  const pt = to.slice(0, 7);
  const byKind = all(
    `SELECT f.kind, SUM(f.net) AS s, SUM(f.discount) AS d, SUM(f.qty) AS q FROM fee_charges f JOIN children ch ON ch.id = f.child_id WHERE f.status = 'open' AND f.period >= ? AND f.period <= ? AND ${inBranch} GROUP BY f.kind`,
    pf,
    pt,
    br,
    br,
  );
  const kind = (k: string) => byKind.find((r) => r.kind === k);
  const mealRevenue = ((kind('meal')?.s as number) ?? 0) + ((kind('meal_refund')?.s as number) ?? 0);
  const foodCost = one(
    "SELECT COALESCE(SUM(amount),0) AS s FROM cash_entries WHERE deleted_at IS NULL AND kind = 'out' AND category = ? AND day >= ? AND day <= ?",
    FOOD_CATEGORY,
    from,
    to,
  ).s as number;
  const lateRow = one(
    `SELECT COUNT(*) AS n, COALESCE(SUM(a.late_minutes),0) AS m FROM attendance a JOIN children ch ON ch.id = a.child_id WHERE a.late_minutes > 0 AND a.day >= ? AND a.day <= ? AND ${inBranch}`,
    from,
    to,
    br,
    br,
  );
  const lateAmount = one(
    `SELECT COALESCE(SUM(f.net),0) AS s FROM fee_charges f JOIN attendance a ON a.id = f.ref_id JOIN children ch ON ch.id = f.child_id WHERE f.kind = 'late' AND f.status = 'open' AND a.day >= ? AND a.day <= ? AND ${inBranch}`,
    from,
    to,
    br,
    br,
  ).s as number;

  const byMethod = Object.fromEntries(PAY_METHODS.map((m) => [m, 0])) as Record<PayMethod, number>;
  const dayMap = new Map<string, { day: string; collected: number; refunded: number }>();
  let collected = 0;
  let refunded = 0;
  for (const p of all(
    `SELECT p.day, p.kind, p.method, SUM(p.amount) AS s FROM fee_payments p JOIN children ch ON ch.id = p.child_id WHERE p.status = 'done' AND p.day >= ? AND p.day <= ? AND ${inBranch} GROUP BY p.day, p.kind, p.method`,
    from,
    to,
    br,
    br,
  )) {
    const d = dayMap.get(p.day) ?? { day: p.day, collected: 0, refunded: 0 };
    if (p.kind === 'receipt') {
      d.collected += p.s;
      collected += p.s;
      byMethod[p.method as PayMethod] += p.s;
    } else {
      d.refunded += p.s;
      refunded += p.s;
      byMethod[p.method as PayMethod] -= p.s;
    }
    dayMap.set(p.day, d);
  }
  const debts = listDebts(ctx, { ...actor, role: 'owner' }, {}).filter((d) => d.balance > 0);
  const cash = all("SELECT kind, category, SUM(amount) AS s FROM cash_entries WHERE deleted_at IS NULL AND day >= ? AND day <= ? GROUP BY kind, category ORDER BY kind, s DESC", from, to).map((r) => ({
    kind: r.kind,
    category: r.category,
    amount: r.s,
  }));
  const served = att.present;
  return {
    from,
    to,
    enrolled,
    reserved,
    newChildren,
    withdrawals,
    transfers,
    attendance: att,
    meals: { served, refundedDays: (kind('meal_refund')?.q as number) ?? 0, mealRevenue, foodCost, costPerMeal: served ? Math.round(foodCost / served) : 0 },
    late: { count: lateRow.n as number, minutes: lateRow.m as number, amount: lateAmount },
    byKind: byKind.map((r) => ({ kind: r.kind as string, amount: r.s as number })),
    charged: byKind.reduce((a, r) => a + (r.s as number), 0),
    discount: byKind.reduce((a, r) => a + (r.d as number), 0),
    collected,
    refunded,
    byMethod,
    byDay: [...dayMap.values()].sort((a, b) => a.day.localeCompare(b.day)),
    debtTotal: debts.reduce((a, d) => a + d.balance, 0),
    debtChildren: debts.length,
    classes,
    cash,
    cashIn: cash.filter((c) => c.kind === 'in').reduce((a, c) => a + c.amount, 0),
    cashOut: cash.filter((c) => c.kind === 'out').reduce((a, c) => a + c.amount, 0),
  };
}

// ---------- Excel
const MONEY = '#,##0';

function sheet(wb: ExcelJS.Workbook, name: string, title: string, head: string[], rows: (string | number)[][], moneyCols: number[]) {
  const ws = wb.addWorksheet(name.slice(0, 31));
  ws.addRow([title]).font = { bold: true, size: 13 };
  ws.addRow([]);
  const h = ws.addRow(head);
  h.font = { bold: true };
  h.eachCell((c) => {
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2E8F0' } };
  });
  for (const r of rows) ws.addRow(r);
  ws.columns.forEach((c, i) => {
    c.width = i === 0 ? 24 : 15;
    if (moneyCols.includes(i)) c.numFmt = MONEY;
  });
  return ws;
}

export async function reportXlsx(ctx: AppContext, actor: Actor, from: string, to: string, lang: Lang): Promise<Buffer> {
  const r = report(ctx, actor, from, to);
  const tr = (s: string) => translate(lang, s);
  const range = `${getShop(ctx).name} · ${from} → ${to}`;
  const wb = new ExcelJS.Workbook();
  sheet(
    wb,
    tr('Tổng quan'),
    `${tr('Báo cáo')} ${range}`,
    [tr('Chỉ tiêu'), tr('Giá trị')],
    [
      [tr('Trẻ đang học'), r.enrolled],
      [tr('Trẻ bảo lưu'), r.reserved],
      [tr('Nhập học mới'), r.newChildren],
      [tr('Chuyển lớp'), r.transfers],
      [tr('Thôi học'), r.withdrawals],
      [tr('Tỷ lệ chuyên cần (%)'), r.attendance.rate],
      [tr('Suất ăn đã phục vụ'), r.meals.served],
      [tr('Ngày hoàn tiền ăn'), r.meals.refundedDays],
      [tr('Tiền ăn thuần'), r.meals.mealRevenue],
      [tr('Chi thực phẩm'), r.meals.foodCost],
      [tr('Chi phí một suất'), r.meals.costPerMeal],
      [tr('Lượt đón muộn'), r.late.count],
      [tr('Phí đón muộn'), r.late.amount],
      [tr('Phải thu thuần'), r.charged],
      [tr('Miễn giảm'), r.discount],
      [tr('Đã thu'), r.collected],
      [tr('Đã hoàn'), r.refunded],
      ...PAY_METHODS.map((m) => [tr(PAY_METHOD_LABELS[m]), r.byMethod[m]] as [string, number]),
      [tr('Công nợ hiện tại'), r.debtTotal],
      [tr('Thu khác'), r.cashIn],
      [tr('Chi'), r.cashOut],
    ],
    [1],
  );
  sheet(wb, tr('Theo khoản'), range, [tr('Khoản'), tr('Số tiền')], r.byKind.map((c) => [tr(CHARGE_KIND_LABELS[c.kind as ChargeKind] ?? c.kind), c.amount]), [1]);
  sheet(
    wb,
    tr('Lớp'),
    range,
    [tr('Mã lớp'), tr('Tên lớp'), tr('Khối'), tr('Sĩ số'), tr('Tối đa'), tr('Lượt có mặt'), tr('Lượt trẻ × ngày'), tr('Chuyên cần (%)')],
    r.classes.map((c) => [c.code, c.name, tr(AGE_GROUP_LABELS[c.ageGroup as AgeGroup]), c.enrolled, c.capacity, c.present, c.childDays, c.attendanceRate]),
    [],
  );
  sheet(wb, tr('Thực thu'), range, [tr('Ngày'), tr('Đã thu'), tr('Đã hoàn')], r.byDay.map((d) => [d.day, d.collected, d.refunded]), [1, 2]);
  sheet(wb, tr('Thu chi'), range, [tr('Nhóm'), tr('Loại'), tr('Số tiền')], r.cash.map((c) => [c.category, tr(c.kind === 'in' ? 'Thu' : 'Chi'), c.amount]), [2]);
  return Buffer.from(await wb.xlsx.writeBuffer());
}

export async function payrollXlsx(ctx: AppContext, actor: Actor, from: string, to: string, lang: Lang): Promise<Buffer> {
  const p = payroll(ctx, actor, from, to);
  const tr = (s: string) => translate(lang, s);
  const wb = new ExcelJS.Workbook();
  const head = [tr('Nhân sự'), tr('Lương cứng'), tr('Thưởng'), tr('Phạt'), tr('Tạm ứng'), tr('Còn nhận')];
  const line = (n: string, r: Omit<(typeof p.rows)[number], 'staffId' | 'name'>) => [n, r.salary, r.bonus, r.penalty, r.advance, r.net];
  const ws = sheet(wb, tr('Tiền lương'), `${tr('Bảng lương')} ${getShop(ctx).name} · ${from} → ${to}`, head, [...p.rows.map((r) => line(r.name, r)), line(tr('Tổng'), p.total)], [1, 2, 3, 4, 5]);
  ws.lastRow!.font = { bold: true };
  sheet(
    wb,
    tr('Khoản điều chỉnh'),
    `${from} → ${to}`,
    [tr('Ngày'), tr('Nhân sự'), tr('Loại'), tr('Số tiền'), tr('Ghi chú')],
    p.items.map((i) => [i.day, i.staffName, tr({ bonus: 'Thưởng', penalty: 'Phạt', advance: 'Tạm ứng', salary: 'Lương cứng' }[i.kind]), i.amount, i.note]),
    [3],
  );
  return Buffer.from(await wb.xlsx.writeBuffer());
}

export async function childrenXlsx(ctx: AppContext, actor: Actor, lang: Lang): Promise<Buffer> {
  const tr = (s: string) => translate(lang, s);
  const wb = new ExcelJS.Workbook();
  const list = listChildren(ctx, actor, {});
  sheet(
    wb,
    tr('Trẻ'),
    `${tr('Danh sách trẻ')} ${getShop(ctx).name}`,
    [tr('Mã'), tr('Họ tên'), tr('Giới tính'), tr('Ngày sinh'), tr('Lớp'), tr('Trạng thái'), tr('Phụ huynh'), tr('SĐT phụ huynh'), tr('Dị ứng'), tr('Công nợ')],
    list.map((s) => [s.code, s.name, tr(GENDER_LABELS[s.gender]), s.birthDay, s.className ?? '', tr(CHILD_STATUS_LABELS[s.status]), s.parentName, s.parentPhone, s.allergies.join(', '), s.balance ?? '']),
    [9],
  );
  return Buffer.from(await wb.xlsx.writeBuffer());
}

export async function debtsXlsx(ctx: AppContext, actor: Actor, lang: Lang): Promise<Buffer> {
  const tr = (s: string) => translate(lang, s);
  const wb = new ExcelJS.Workbook();
  sheet(
    wb,
    tr('Công nợ'),
    `${tr('Công nợ học phí')} ${getShop(ctx).name}`,
    [tr('Mã'), tr('Họ tên'), tr('Lớp'), tr('Phụ huynh'), tr('SĐT phụ huynh'), tr('Phải thu'), tr('Đã thu'), tr('Đã hoàn'), tr('Còn nợ')],
    listDebts(ctx, actor, {}).map((d) => [d.code, d.name, d.className ?? '', d.parentName, d.parentPhone, d.charged, d.paid, d.refunded, d.balance]),
    [5, 6, 7, 8],
  );
  return Buffer.from(await wb.xlsx.writeBuffer());
}
