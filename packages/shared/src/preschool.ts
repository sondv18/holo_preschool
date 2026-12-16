// SPDX-License-Identifier: GPL-3.0-or-later
// Lõi mầm non (docs/02-dac-ta.md): năm học, lớp theo độ tuổi, hồ sơ trẻ, người đón, điểm danh đến / về,
// đón trả, báo nghỉ, suất ăn, sổ liên lạc, sức khỏe, học phí tháng. Tiền là số nguyên đồng; ngày YYYY-MM-DD
// theo múi giờ của trường; mốc thời gian mili-giây UTC.
import { z } from 'zod';
import { normalizeSearch } from './text.ts';

const str = (max: number) => z.string().trim().max(max);
const money = z.number().int().min(0).max(10_000_000_000);
const id = z.string().min(1).max(64);
const optId = z
  .string()
  .max(64)
  .nullish()
  .transform((v) => v || null);
export const DayStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Ngày không hợp lệ');
export const PeriodStr = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Kỳ không hợp lệ (YYYY-MM)');
const hm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Giờ không hợp lệ (HH:MM)');
const reason = (msg: string) => str(300).min(1, msg);
const clientKey = z.string().min(8).max(64);
const phone = str(20)
  .default('')
  .transform((v) => v.replace(/[^\d+]/g, ''));
/** Nhãn dị ứng: chữ thường, bỏ trùng (so khớp với món ăn không phân biệt dấu). */
const tags = z
  .array(str(40))
  .max(30)
  .default([])
  .transform((a) => [...new Set(a.map((x) => x.trim()).filter(Boolean))]);
/** Ảnh nhỏ (đã thu nhỏ ở trình duyệt) dạng data URL, tối đa ~300 KB. */
export const PhotoStr = z
  .string()
  .max(420_000, 'Ảnh quá lớn, chọn ảnh nhỏ hơn')
  .regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/, 'Ảnh không hợp lệ');

// ---------- thanh toán
export const PAY_METHODS = ['cash', 'transfer', 'card'] as const;
export type PayMethod = (typeof PAY_METHODS)[number];
export const PAY_METHOD_LABELS: Record<PayMethod, string> = { cash: 'Tiền mặt', transfer: 'Chuyển khoản', card: 'Thẻ' };

// ---------- danh mục
export const BranchInput = z.object({ name: str(120).min(1, 'Nhập tên cơ sở'), address: str(300).default(''), active: z.boolean().default(true) });
export interface BranchDto extends z.infer<typeof BranchInput> {
  id: string;
}

export const RoomInput = z.object({
  branchId: id,
  name: str(80).min(1, 'Nhập tên phòng'),
  capacity: z.number().int().min(0).max(1000).default(0),
  active: z.boolean().default(true),
});
export interface RoomDto extends z.infer<typeof RoomInput> {
  id: string;
  branchName: string;
}

export const SchoolYearInput = z
  .object({ name: str(40).min(1, 'Nhập tên năm học'), fromDay: DayStr, toDay: DayStr, active: z.boolean().default(true) })
  .refine((v) => v.fromDay < v.toDay, { message: 'Ngày bắt đầu phải trước ngày kết thúc' });
export interface SchoolYearDto {
  id: string;
  name: string;
  fromDay: string;
  toDay: string;
  active: boolean;
}

/** Phụ phí: đồ dùng, ngoại khóa, xe đưa đón… theo tháng hoặc thu một lần. */
export const SERVICE_KINDS = ['supply', 'extra', 'bus', 'other'] as const;
export type ServiceKind = (typeof SERVICE_KINDS)[number];
export const SERVICE_KIND_LABELS: Record<ServiceKind, string> = { supply: 'Đồ dùng', extra: 'Ngoại khóa', bus: 'Xe đưa đón', other: 'Khác' };
export const ServiceInput = z.object({
  name: str(120).min(1, 'Nhập tên khoản phí'),
  kind: z.enum(SERVICE_KINDS),
  amount: money,
  cycle: z.enum(['month', 'once']).default('month'),
  /** Áp cho mọi trẻ đang học (đồ dùng); tắt thì chỉ trẻ đăng ký (xe, ngoại khóa). */
  applyAll: z.boolean().default(false),
  active: z.boolean().default(true),
});
export interface ServiceDto extends z.infer<typeof ServiceInput> {
  id: string;
}

export const StaffInput = z.object({
  name: str(80).min(1, 'Nhập tên'),
  phone: str(30).default(''),
  userId: optId,
  isTeacher: z.boolean().default(true),
  sort: z.number().int().min(0).max(100000).default(0),
  active: z.boolean().default(true),
});
export interface StaffDto extends z.infer<typeof StaffInput> {
  id: string;
}

// ---------- lớp
export const AGE_GROUPS = ['nursery', 'small', 'medium', 'large'] as const;
export type AgeGroup = (typeof AGE_GROUPS)[number];
export const AGE_GROUP_LABELS: Record<AgeGroup, string> = { nursery: 'Nhà trẻ', small: 'Mầm', medium: 'Chồi', large: 'Lá' };
/** Tuổi (tháng) gợi ý của từng khối, dùng cảnh báo khi xếp lớp. */
export const AGE_GROUP_MONTHS: Record<AgeGroup, [number, number]> = { nursery: [6, 36], small: [36, 48], medium: [48, 60], large: [60, 72] };

export const ClassInput = z.object({
  code: str(30).min(1, 'Nhập mã lớp'),
  name: str(120).min(1, 'Nhập tên lớp'),
  schoolYearId: id,
  branchId: id,
  roomId: optId,
  ageGroup: z.enum(AGE_GROUPS),
  teacherId: optId,
  assistantId: optId,
  capacity: z.number().int().min(1).max(200),
  /** Học phí tháng (trọn tháng). */
  tuition: money,
  /** Tiền ăn một ngày. */
  mealPrice: money,
  active: z.boolean().default(true),
  note: str(1000).default(''),
});
export interface ClassDto extends z.infer<typeof ClassInput> {
  id: string;
  schoolYearName: string;
  branchName: string;
  roomName: string | null;
  teacherName: string | null;
  assistantName: string | null;
  /** Số trẻ đang xếp vào lớp (đang học + bảo lưu). */
  enrolled: number;
}

// ---------- trẻ, phụ huynh, người đón
export const CHILD_STATUSES = ['pending', 'active', 'reserved', 'withdrawn', 'graduated'] as const;
export type ChildStatus = (typeof CHILD_STATUSES)[number];
export const CHILD_STATUS_LABELS: Record<ChildStatus, string> = { pending: 'Chờ nhập học', active: 'Đang học', reserved: 'Bảo lưu', withdrawn: 'Thôi học', graduated: 'Đã ra trường' };
export const GENDERS = ['m', 'f'] as const;
export const GENDER_LABELS: Record<(typeof GENDERS)[number], string> = { m: 'Nam', f: 'Nữ' };

export const ChildInput = z.object({
  name: str(100).min(1, 'Nhập họ tên trẻ'),
  nickname: str(40).default(''),
  gender: z.enum(GENDERS),
  birthDay: DayStr,
  branchId: optId,
  address: str(300).default(''),
  /** Thực phẩm trẻ dị ứng (tôm, sữa bò, đậu phộng…): cảnh báo khi thực đơn có món chứa. */
  allergies: tags,
  allergyNote: str(500).default(''),
  /** Bệnh nền, thuốc đang dùng, lưu ý sức khỏe. */
  healthNote: str(1000).default(''),
  note: str(1000).default(''),
  photo: PhotoStr.nullish().transform((v) => v ?? null),
});
export interface ChildDto extends Omit<z.infer<typeof ChildInput>, 'photo'> {
  id: string;
  code: string;
  status: ChildStatus;
  classId: string | null;
  className: string | null;
  ageMonths: number;
  /** Phụ huynh liên lạc chính (tên, SĐT). */
  parentName: string;
  parentPhone: string;
  /** Công nợ; null khi người xem không có quyền học phí. */
  balance: number | null;
  hasPhoto: boolean;
  createdAt: number;
}

export const GuardianInput = z.object({
  name: str(100).min(1, 'Nhập họ tên'),
  relation: str(40).min(1, 'Nhập quan hệ với trẻ'),
  phone,
  /** Phụ huynh liên lạc chính (nhận phiếu báo phí, thông báo). */
  isPrimary: z.boolean().default(false),
  /** Được ủy quyền đón trẻ. */
  canPickup: z.boolean().default(true),
  /** Giấy tờ đối chiếu khi đón (ví dụ 4 số cuối CCCD). */
  idNote: str(80).default(''),
  /** Ủy quyền tạm thời đến hết ngày này; trống = không hạn. */
  validUntil: z.union([DayStr, z.literal('')]).default(''),
  note: str(300).default(''),
  photo: PhotoStr.nullish().transform((v) => v ?? null),
  active: z.boolean().default(true),
});
export interface GuardianDto extends z.infer<typeof GuardianInput> {
  id: string;
  childId: string;
  createdBy: string | null;
  updatedAt: number;
}

// ---------- vòng đời: xếp lớp, chuyển lớp, bảo lưu, thôi học
export const PlaceInput = z.object({ classId: id, fromDay: DayStr });
export const TransferInput = z.object({ toClassId: id, day: DayStr, reason: reason('Nhập lý do chuyển lớp') });
export const ReserveInput = z.object({ from: DayStr, until: DayStr, reason: reason('Nhập lý do bảo lưu') }).refine((v) => v.from <= v.until, {
  message: 'Ngày bắt đầu phải trước ngày kết thúc',
});
export const ResumeInput = z.object({ day: DayStr });
export const WithdrawInput = z.object({ day: DayStr, reason: reason('Nhập lý do thôi học'), graduate: z.boolean().default(false) });
export interface MemberDto {
  id: string;
  classId: string;
  className: string;
  fromDay: string;
  toDay: string | null;
  endReason: string | null;
}
export interface PauseDto {
  id: string;
  fromDay: string;
  untilDay: string;
  reason: string;
}

// ---------- báo nghỉ, điểm danh, đón trả
export const LeaveInput = z
  .object({ fromDay: DayStr, toDay: DayStr, reason: reason('Nhập lý do nghỉ'), source: str(100).default('') })
  .refine((v) => v.fromDay <= v.toDay, { message: 'Ngày bắt đầu phải trước ngày kết thúc' });
export interface LeaveDto {
  id: string;
  childId: string;
  fromDay: string;
  toDay: string;
  reason: string;
  source: string;
  reportedAt: number;
  reportedDay: string;
  reportedMin: number;
  /** Báo trước giờ chốt suất ăn của ngày nghỉ đầu tiên. */
  onTime: boolean;
  status: 'open' | 'void';
  createdBy: string | null;
}
export const CheckInInput = z.object({ childId: id, day: DayStr.optional(), broughtBy: str(100).default(''), note: str(300).default('') });
export const AbsentInput = z.object({ childId: id, day: DayStr.optional(), note: str(300).default('') });
export const CheckOutInput = z.object({ childId: id, guardianId: id, note: str(300).default('') });
export const UndoInput = z.object({ childId: id, day: DayStr, reason: reason('Nhập lý do') });

export type DayState = 'present' | 'out' | 'notice' | 'absent' | 'pending';
export const DAY_STATE_LABELS: Record<DayState, string> = { present: 'Đang ở trường', out: 'Đã về', notice: 'Nghỉ có báo', absent: 'Nghỉ không báo', pending: 'Chưa đến' };
export interface RollItemDto {
  childId: string;
  code: string;
  name: string;
  nickname: string;
  gender: 'm' | 'f';
  ageMonths: number;
  allergies: string[];
  state: DayState;
  checkInAt: number | null;
  checkInBy: string | null;
  broughtBy: string;
  checkOutAt: number | null;
  checkOutBy: string | null;
  pickupName: string | null;
  pickupRelation: string | null;
  lateMinutes: number;
  lateFee: number;
  leaveReason: string | null;
  note: string;
  hasDailyNote: boolean;
}
export interface RollDto {
  day: string;
  classId: string;
  className: string;
  pickupEnd: string;
  items: RollItemDto[];
  counts: Record<DayState, number> & { total: number };
}
export interface PickupOptionDto {
  id: string;
  name: string;
  relation: string;
  phone: string;
  idNote: string;
  photo: string | null;
  /** null = đón được; ngược lại là lý do không được giao trẻ. */
  blocked: string | null;
}

// ---------- sổ liên lạc, sức khỏe, sự cố
export const MEAL_LEVELS = ['all', 'most', 'little', 'none'] as const;
export const MEAL_LEVEL_LABELS: Record<(typeof MEAL_LEVELS)[number], string> = { all: 'Ăn hết', most: 'Ăn gần hết', little: 'Ăn ít', none: 'Không ăn' };
export const NAP_LEVELS = ['good', 'short', 'none'] as const;
export const NAP_LEVEL_LABELS: Record<(typeof NAP_LEVELS)[number], string> = { good: 'Ngủ ngon', short: 'Ngủ ít', none: 'Không ngủ' };
export const DailyNoteInput = z.object({
  childId: id,
  day: DayStr,
  meal: z.union([z.enum(MEAL_LEVELS), z.literal('')]).default(''),
  nap: z.union([z.enum(NAP_LEVELS), z.literal('')]).default(''),
  hygiene: str(200).default(''),
  activity: str(500).default(''),
  comment: str(1000).default(''),
});
export interface DailyNoteDto extends z.infer<typeof DailyNoteInput> {
  id: string;
  by: string | null;
  updatedAt: number;
}
export const HealthInput = z.object({
  day: DayStr,
  /** kg, một số lẻ; lưu gam. */
  weightKg: z.number().min(0).max(80).nullish(),
  /** cm, một số lẻ; lưu mm. */
  heightCm: z.number().min(0).max(180).nullish(),
  note: str(500).default(''),
});
export interface HealthDto {
  id: string;
  day: string;
  weightKg: number | null;
  heightCm: number | null;
  note: string;
  by: string | null;
}
export const IncidentInput = z.object({
  childId: id,
  day: DayStr,
  time: hm,
  kind: str(60).min(1, 'Nhập loại sự cố'),
  description: str(1000).min(1, 'Mô tả sự cố'),
  action: str(1000).default(''),
  parentInformed: z.boolean().default(false),
});
export interface IncidentDto extends z.infer<typeof IncidentInput> {
  id: string;
  childName: string;
  by: string | null;
  createdAt: number;
}

// ---------- thực đơn, suất ăn
export const MEAL_SLOTS = ['breakfast', 'lunch', 'snack'] as const;
export type MealSlot = (typeof MEAL_SLOTS)[number];
export const MEAL_SLOT_LABELS: Record<MealSlot, string> = { breakfast: 'Bữa sáng', lunch: 'Bữa trưa', snack: 'Bữa chiều' };
export const MenuItemInput = z.object({ day: DayStr, slot: z.enum(MEAL_SLOTS), dish: str(200).min(1, 'Nhập tên món'), allergens: tags });
export const MenuWeekInput = z.object({ from: DayStr, branchId: optId, items: z.array(MenuItemInput).max(200) });
export interface MenuItemDto extends z.infer<typeof MenuItemInput> {
  id: string;
}
export interface AllergyWarningDto {
  childId: string;
  childName: string;
  className: string;
  /** Món có chất trẻ dị ứng (đã khớp nhãn). */
  dishes: { slot: MealSlot; dish: string; allergen: string }[];
  /** Trẻ có ghi dị ứng nhưng không trùng món nào: vẫn liệt kê để bếp lưu ý. */
  allergies: string[];
  allergyNote: string;
}
export interface MealDayDto {
  day: string;
  menu: MenuItemDto[];
  classes: { classId: string; name: string; enrolled: number; present: number; pending: number; notice: number; absent: number; meals: number }[];
  totalMeals: number;
  warnings: AllergyWarningDto[];
}

// ---------- học phí
export const CHARGE_KINDS = ['tuition', 'meal', 'service', 'late', 'meal_refund', 'tuition_refund', 'adjust', 'credit'] as const;
export type ChargeKind = (typeof CHARGE_KINDS)[number];
export const CHARGE_KIND_LABELS: Record<ChargeKind, string> = {
  tuition: 'Học phí tháng',
  meal: 'Tiền ăn',
  service: 'Phụ phí',
  late: 'Phí đón muộn',
  meal_refund: 'Hoàn tiền ăn ngày nghỉ có báo',
  tuition_refund: 'Giảm trừ học phí ngày nghỉ',
  adjust: 'Điều chỉnh',
  credit: 'Ghi có thôi học',
};
export const MonthlyInput = z.object({ period: PeriodStr, classId: optId });
export const DiscountInput = z
  .object({
    childId: id,
    kind: z.enum(['percent', 'amount']),
    value: z.number().int().min(1, 'Nhập mức giảm').max(10_000_000_000),
    reason: reason('Nhập lý do miễn giảm'),
    fromPeriod: PeriodStr,
    toPeriod: z.union([PeriodStr, z.literal('')]).default(''),
  })
  .refine((v) => v.kind !== 'percent' || v.value <= 100, { message: 'Giảm tối đa 100%' })
  .refine((v) => !v.toPeriod || v.fromPeriod <= v.toPeriod, { message: 'Kỳ bắt đầu phải trước kỳ kết thúc' });
export interface DiscountDto {
  id: string;
  childId: string;
  kind: 'percent' | 'amount';
  value: number;
  reason: string;
  fromPeriod: string;
  toPeriod: string;
  status: 'open' | 'void';
  createdBy: string | null;
  createdAt: number;
}
export const ChildServiceInput = z.object({ serviceId: id, fromPeriod: PeriodStr, toPeriod: z.union([PeriodStr, z.literal('')]).default('') });
export interface ChildServiceDto {
  id: string;
  serviceId: string;
  name: string;
  kind: ServiceKind;
  amount: number;
  cycle: 'month' | 'once';
  fromPeriod: string;
  toPeriod: string;
}
export const AdjustInput = z.object({
  childId: id,
  amount: z
    .number()
    .int()
    .min(-10_000_000_000)
    .max(10_000_000_000)
    .refine((v) => v !== 0, 'Nhập số tiền'),
  reason: reason('Nhập lý do điều chỉnh'),
});
export const VoidInput = z.object({ reason: reason('Nhập lý do hủy') });
export const ReceiptInput = z.object({
  clientKey,
  childId: id,
  amount: money.min(1, 'Nhập số tiền'),
  method: z.enum(PAY_METHODS).default('cash'),
  note: str(300).default(''),
});
export const RefundInput = z.object({
  clientKey,
  childId: id,
  amount: money.min(1, 'Nhập số tiền'),
  method: z.enum(PAY_METHODS).default('cash'),
  reason: reason('Nhập lý do hoàn tiền'),
});
export interface ChargeDto {
  id: string;
  childId: string;
  className: string | null;
  kind: ChargeKind;
  period: string | null;
  qty: number;
  unitPrice: number;
  amount: number;
  discount: number;
  discountReason: string;
  net: number;
  note: string;
  day: string;
  status: 'open' | 'void';
  voidReason: string | null;
  createdBy: string | null;
  createdAt: number;
}
export interface PaymentDto {
  id: string;
  code: string;
  childId: string;
  childName: string;
  childCode: string;
  kind: 'receipt' | 'refund';
  day: string;
  method: PayMethod;
  amount: number;
  note: string;
  status: 'done' | 'void';
  voidReason: string | null;
  createdBy: string | null;
  createdAt: number;
}
export interface DebtRowDto {
  childId: string;
  code: string;
  name: string;
  className: string | null;
  parentName: string;
  parentPhone: string;
  charged: number;
  paid: number;
  refunded: number;
  balance: number;
}
/** Phiếu báo phí tháng gửi phụ huynh. */
export interface FeeNoticeDto {
  period: string;
  child: { id: string; code: string; name: string; className: string | null; parentName: string; parentPhone: string };
  lines: ChargeDto[];
  /** Nợ cũ (dương) / tiền thừa (âm) trước các khoản của kỳ này. */
  previousBalance: number;
  periodTotal: number;
  totalDue: number;
  schoolName: string;
  schoolAddress: string;
  schoolPhone: string;
  qrPayload: string | null;
  bankAccountNo: string;
  bankAccountName: string;
  transferContent: string;
}
export interface ChildDetailDto {
  child: ChildDto;
  guardians: GuardianDto[];
  members: MemberDto[];
  pauses: PauseDto[];
  leaves: LeaveDto[];
  attendance: { day: string; state: DayState; checkInAt: number | null; checkOutAt: number | null; pickupName: string | null; lateMinutes: number }[];
  notes: DailyNoteDto[];
  health: HealthDto[];
  incidents: IncidentDto[];
  /** Phần học phí: rỗng khi người xem không có quyền học phí. */
  charges: ChargeDto[];
  payments: PaymentDto[];
  discounts: DiscountDto[];
  services: ChildServiceDto[];
  totals: { charged: number; paid: number; refunded: number; balance: number } | null;
}

// ---------- chính sách
export const PolicySchema = z.object({
  /** Ngày học trong tuần: 1 = thứ Hai … 7 = Chủ nhật. */
  schoolDays: z.array(z.number().int().min(1).max(7)).min(1).max(7).default([1, 2, 3, 4, 5]),
  /** Ngày nghỉ lễ: không tính học phí ngày, tiền ăn. */
  holidays: z.array(DayStr).max(366).default([]),
  /** BR-13: báo nghỉ trước giờ này của ngày nghỉ thì được hoàn tiền ăn. */
  mealCutoff: hm.default('08:30'),
  /** BR-10: giờ đón chậm nhất; sau giờ này + thời gian ân hạn thì tính phí đón muộn. */
  pickupEnd: hm.default('17:15'),
  lateGraceMinutes: z.number().int().min(0).max(120).default(10),
  lateBlockMinutes: z.number().int().min(1).max(240).default(15),
  lateFeePerBlock: money.default(20_000),
  /** BR-19: nghỉ có báo từ số ngày này trở lên trong tháng thì giảm trừ học phí (0 = không giảm trừ). */
  leaveDeductMinDays: z.number().int().min(0).max(31).default(0),
  leaveDeductPercent: z.number().int().min(0).max(100).default(50),
  /** BR-22: tỷ lệ hoàn học phí những ngày còn lại khi thôi học. */
  refundPercent: z.number().int().min(0).max(100).default(100),
  /** BR-21: miễn giảm tối đa (%) không cần quyền quản lý. */
  maxDiscountPercent: z.number().int().min(0).max(100).default(10),
});
export type Policy = z.infer<typeof PolicySchema>;

// ---------- hàm thuần (dùng chung server, giao diện, test)
function parts(ms: number, timeZone?: string) {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: timeZone || undefined, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(
    new Date(ms),
  );
  const get = (k: string) => p.find((x) => x.type === k)!.value;
  return { day: `${get('year')}-${get('month')}-${get('day')}`, min: Number(get('hour')) * 60 + Number(get('minute')) };
}
/** Ngày yyyy-mm-dd theo múi giờ (không phụ thuộc múi giờ của máy). */
export const dayOf = (ms: number, timeZone?: string): string => parts(ms, timeZone).day;
/** Phút trong ngày (0..1439) theo múi giờ. */
export const minuteOf = (ms: number, timeZone?: string): number => parts(ms, timeZone).min;
export const hmToMin = (s: string): number => Number(s.slice(0, 2)) * 60 + Number(s.slice(3, 5));
export const minToHm = (m: number): string => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
/** Thứ trong tuần: 1 = thứ Hai … 7 = Chủ nhật. */
export function weekdayOf(day: string): number {
  const w = new Date(`${day}T00:00:00Z`).getUTCDay();
  return w === 0 ? 7 : w;
}
/** Thứ Hai của tuần chứa ngày. */
export const mondayOf = (day: string): string => addDays(day, 1 - weekdayOf(day));
/** Ngày đầu / cuối của kỳ YYYY-MM. */
export function monthRange(period: string): [string, string] {
  const [y, m] = period.split('-').map(Number) as [number, number];
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return [`${period}-01`, `${period}-${String(last).padStart(2, '0')}`];
}
export function nextPeriod(period: string): string {
  const [y, m] = period.split('-').map(Number) as [number, number];
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`;
}
export function prevPeriod(period: string): string {
  const [y, m] = period.split('-').map(Number) as [number, number];
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`;
}
/** Ngày học trong khoảng [from, to]: đúng thứ học, không phải ngày lễ. */
export function schoolDaysBetween(from: string, to: string, policy: Pick<Policy, 'schoolDays' | 'holidays'>): string[] {
  const out: string[] = [];
  const hol = new Set(policy.holidays);
  for (let d = from, i = 0; d <= to && i < 400; d = addDays(d, 1), i++) if (policy.schoolDays.includes(weekdayOf(d)) && !hol.has(d)) out.push(d);
  return out;
}
/** Chia tiền theo tỷ lệ, làm tròn đến đồng. */
export const prorate = (amount: number, part: number, whole: number): number => (whole <= 0 ? 0 : Math.round((amount * part) / whole));
/** Tuổi theo tháng tròn tại ngày `day`. */
export function ageMonths(birthDay: string, day: string): number {
  const [by, bm, bd] = birthDay.split('-').map(Number) as [number, number, number];
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  return Math.max(0, (y - by) * 12 + (m - bm) - (d < bd ? 1 : 0));
}
/** BR-10: phí đón muộn = số khối phút (làm tròn lên) × đơn giá, chỉ khi muộn quá thời gian ân hạn. */
export function lateFee(lateMinutes: number, p: Pick<Policy, 'lateGraceMinutes' | 'lateBlockMinutes' | 'lateFeePerBlock'>): number {
  if (lateMinutes <= p.lateGraceMinutes) return 0;
  return Math.ceil(lateMinutes / p.lateBlockMinutes) * p.lateFeePerBlock;
}
/** BR-13: báo nghỉ lúc (reportedDay, reportedMin) có kịp giờ chốt suất ăn của ngày `day` không. */
export const leaveOnTime = (reportedDay: string, reportedMin: number, day: string, cutoffMin: number): boolean => reportedDay < day || (reportedDay === day && reportedMin < cutoffMin);
/** Chuẩn hóa để so khớp dị ứng / tìm kiếm: chữ thường, bỏ dấu, gộp khoảng trắng. */
export const foldText = normalizeSearch;
/** BR-16: chất dị ứng của trẻ có trong món: khớp theo nhãn dị ứng của món, hoặc tên món chứa nhãn. */
export function allergyHits(childAllergies: string[], dish: { dish: string; allergens: string[] }): string[] {
  const dishTags = dish.allergens.map(foldText);
  const name = foldText(dish.dish);
  return childAllergies.filter((a) => {
    const f = foldText(a);
    return !!f && (dishTags.includes(f) || name.includes(f));
  });
}
