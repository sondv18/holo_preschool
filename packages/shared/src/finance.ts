// SPDX-License-Identifier: GPL-3.0-or-later
// Thu chi, kiểm két, tiền lương, báo cáo (docs/02-dac-ta.md mục 8, 10, 11). Tiền là số nguyên đồng.
import { z } from 'zod';
import { type PayMethod, PAY_METHODS } from './preschool.ts';

const str = (max: number) => z.string().trim().max(max);
const money = z.number().int().min(0).max(1_000_000_000);
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Ngày không hợp lệ');

// ---------- thu chi
export const CASH_KINDS = ['in', 'out'] as const;
export type CashKind = (typeof CASH_KINDS)[number];
/** Nhóm gợi ý; người dùng gõ nhóm khác được. */
/** Nhóm chi mua thực phẩm: dùng tính chi phí suất ăn (báo cáo). */
export const FOOD_CATEGORY = 'Thực phẩm';
export const CASH_CATEGORIES: Record<CashKind, string[]> = {
  in: ['Bán đồng phục', 'Thu khác'],
  out: [FOOD_CATEGORY, 'Mặt bằng', 'Điện nước', 'Đồ dùng, học liệu', 'Lương', 'Tạm ứng', 'Nộp ngân hàng', 'Chi khác'],
};
export const CashEntryInput = z.object({
  kind: z.enum(CASH_KINDS),
  category: str(60).min(1, 'Chọn nhóm thu chi'),
  amount: money.min(1, 'Nhập số tiền'),
  method: z.enum(PAY_METHODS).default('cash'),
  note: str(300).default(''),
  day: day.optional(),
});
export interface CashEntryDto {
  id: string;
  day: string;
  kind: CashKind;
  category: string;
  amount: number;
  method: PayMethod;
  note: string;
  createdBy: string | null;
  createdAt: number;
}
export const CashCountInput = z.object({ day, counted: money, note: str(300).default('') });
export interface CashBookDto {
  day: string;
  /** Tồn đầu ngày = số kiểm két gần nhất trước ngày này (0 nếu chưa kiểm lần nào). */
  opening: number;
  openingFrom: string | null;
  /** Thu học phí tiền mặt − hoàn tiền mặt trong ngày. */
  feeCash: number;
  cashIn: number;
  cashOut: number;
  expected: number;
  count: { counted: number; expected: number; diff: number; note: string; by: string | null; at: number } | null;
  entries: CashEntryDto[];
  /** Ngoài tiền mặt: chuyển khoản, thẻ thu học phí trong ngày (để đối chiếu sao kê). */
  feeTransfer: number;
  feeCard: number;
  /** Phiếu thu, phiếu hoàn trong ngày. */
  payments: { code: string; kind: 'receipt' | 'refund'; studentName: string; method: PayMethod; amount: number; status: 'done' | 'void' }[];
}

// ---------- tiền lương
export const PAYROLL_KINDS = ['bonus', 'penalty', 'advance', 'salary'] as const;
export type PayrollKind = (typeof PAYROLL_KINDS)[number];
export const PAYROLL_KIND_LABELS: Record<PayrollKind, string> = { bonus: 'Thưởng', penalty: 'Phạt', advance: 'Tạm ứng', salary: 'Lương cứng' };
/** Lương cứng mỗi tháng của nhân sự, áp dụng từ ngày `from`. Bảng lương chia theo số ngày của kỳ trong tháng. */
export const StaffSalaryInput = z.object({ amount: money, from: day });
export interface StaffSalaryDto {
  /** Mức đang áp dụng hôm nay (0 = không có lương cứng). */
  amount: number;
  history: { from: string; amount: number; by: string | null }[];
}

export const PayrollItemInput = z.object({
  staffId: z.string().min(1).max(64),
  day,
  kind: z.enum(PAYROLL_KINDS),
  amount: money.min(1, 'Nhập số tiền'),
  note: str(300).default(''),
});
export interface PayrollItemDto {
  id: string;
  staffId: string;
  staffName: string;
  day: string;
  kind: PayrollKind;
  amount: number;
  note: string;
  createdBy: string | null;
  createdAt: number;
}
export interface PayrollRowDto {
  staffId: string;
  name: string;
  bonus: number;
  penalty: number;
  advance: number;
  salary: number;
  /** Còn nhận = lương cứng + thưởng − phạt − tạm ứng. */
  net: number;
}
export interface PayrollDto {
  from: string;
  to: string;
  rows: PayrollRowDto[];
  total: Omit<PayrollRowDto, 'staffId' | 'name'>;
  items: PayrollItemDto[];
  /** Kỳ đã chốt giao với khoảng đang xem. */
  closed: PayrollPeriodDto[];
}
export const PeriodInput = z.object({ from: day, to: day }).refine((p) => p.from <= p.to, { message: 'Ngày bắt đầu phải trước ngày kết thúc' });
export const ReopenInput = z.object({ reason: str(300).min(1, 'Nhập lý do mở chốt') });
export interface PayrollPeriodDto {
  id: string;
  from: string;
  to: string;
  status: 'closed' | 'reopened';
  closedBy: string | null;
  closedAt: number;
  reopenedBy: string | null;
  reopenedAt: number | null;
  reopenReason: string | null;
}

export function payrollNet(r: Pick<PayrollRowDto, 'bonus' | 'salary' | 'penalty' | 'advance'>): number {
  return r.bonus + r.salary - r.penalty - r.advance;
}

// ---------- báo cáo (mục 12)
export interface ReportDto {
  from: string;
  to: string;
  /** Sĩ số: trẻ đang học / bảo lưu hiện tại, nhập học mới, thôi học, chuyển lớp trong kỳ. */
  enrolled: number;
  reserved: number;
  newChildren: number;
  withdrawals: number;
  transfers: number;
  /** Chuyên cần: lượt trẻ × ngày học trong kỳ. */
  attendance: { childDays: number; present: number; notice: number; absent: number; rate: number };
  /** Suất ăn: số suất đã ăn (ngày có mặt), ngày được hoàn tiền ăn, doanh thu tiền ăn thuần, chi thực phẩm. */
  meals: { served: number; refundedDays: number; mealRevenue: number; foodCost: number; costPerMeal: number };
  late: { count: number; minutes: number; amount: number };
  byKind: { kind: string; amount: number }[];
  charged: number;
  discount: number;
  collected: number;
  refunded: number;
  byMethod: Record<PayMethod, number>;
  byDay: { day: string; collected: number; refunded: number }[];
  /** Công nợ hiện tại (toàn bộ, không theo kỳ). */
  debtTotal: number;
  debtChildren: number;
  classes: { classId: string; code: string; name: string; ageGroup: string; enrolled: number; capacity: number; present: number; childDays: number; attendanceRate: number }[];
  cash: { kind: CashKind; category: string; amount: number }[];
  cashIn: number;
  cashOut: number;
}
