// SPDX-License-Identifier: GPL-3.0-or-later
// Vai trò và quyền của trường mầm non (docs/02-dac-ta.md mục 10). Dữ liệu trẻ em là dữ liệu nhạy cảm:
// mỗi vai trò chỉ được phần việc của mình; máy chủ luôn kiểm lại.

export type SystemRole = 'owner' | 'manager' | 'office' | 'cashier' | 'teacher' | 'kitchen';
export const SYSTEM_ROLES: SystemRole[] = ['owner', 'manager', 'office', 'cashier', 'teacher', 'kitchen'];

export const ROLE_LABELS: Record<SystemRole, string> = {
  owner: 'Chủ trường / hiệu trưởng',
  manager: 'Quản lý / hiệu phó',
  office: 'Văn phòng / tuyển sinh',
  cashier: 'Kế toán / thu ngân',
  teacher: 'Giáo viên',
  kitchen: 'Nhà bếp',
};

export type Permission =
  | 'class.view' // xem lớp (giáo viên: lớp mình phụ trách)
  | 'class.view_all' // xem mọi lớp, mọi trẻ của cơ sở
  | 'class.manage' // tạo / sửa lớp, năm học
  | 'child.view' // xem hồ sơ trẻ, người đón (giáo viên: trẻ lớp mình)
  | 'child.manage' // sửa hồ sơ trẻ, phụ huynh, NGƯỜI ĐƯỢC ỦY QUYỀN ĐÓN
  | 'child.care' // sổ liên lạc, sức khỏe, sự cố
  | 'child.lifecycle' // xếp lớp, chuyển lớp, bảo lưu
  | 'child.withdraw' // thôi học + ghi có hoàn phí
  | 'attendance.mark' // điểm danh đến / về, báo nghỉ, giao trẻ
  | 'attendance.undo' // hủy lượt điểm danh đã ghi (có lý do)
  | 'meal.view' // báo ăn, cảnh báo dị ứng
  | 'meal.manage' // lập thực đơn
  | 'fee.view'
  | 'fee.collect' // lập phí tháng, phiếu thu
  | 'fee.discount_any' // miễn giảm vượt mức không cần duyệt
  | 'fee.void' // hủy phiếu thu, khoản phải thu; khoản điều chỉnh
  | 'fee.refund' // phiếu hoàn tiền
  | 'cash.manage' // thu chi, kiểm két
  | 'payroll.view_all'
  | 'payroll.manage'
  | 'payroll.close'
  | 'report.view'
  | 'audit.view'
  | 'catalog.manage' // cơ sở, phòng, phụ phí, nhân sự
  | 'settings.manage'
  | 'users.manage';

const ALL: Permission[] = [
  'class.view',
  'class.view_all',
  'class.manage',
  'child.view',
  'child.manage',
  'child.care',
  'child.lifecycle',
  'child.withdraw',
  'attendance.mark',
  'attendance.undo',
  'meal.view',
  'meal.manage',
  'fee.view',
  'fee.collect',
  'fee.discount_any',
  'fee.void',
  'fee.refund',
  'cash.manage',
  'payroll.view_all',
  'payroll.manage',
  'payroll.close',
  'report.view',
  'audit.view',
  'catalog.manage',
  'settings.manage',
  'users.manage',
];

const MATRIX: Record<SystemRole, Permission[]> = {
  owner: ALL,
  manager: ALL.filter((p) => !['payroll.close', 'settings.manage', 'users.manage'].includes(p)),
  office: ['class.view', 'class.view_all', 'class.manage', 'child.view', 'child.manage', 'child.care', 'child.lifecycle', 'attendance.mark', 'meal.view', 'fee.view', 'fee.collect'],
  // Kế toán không xem hồ sơ trẻ (dị ứng, sức khỏe, người đón): chỉ tên, lớp, phụ huynh trên màn học phí
  cashier: ['fee.view', 'fee.collect', 'cash.manage'],
  // Giáo viên: chỉ trẻ lớp mình phụ trách; không sửa người được ủy quyền đón
  teacher: ['class.view', 'child.view', 'child.care', 'attendance.mark', 'meal.view'],
  // Nhà bếp: số suất ăn và danh sách dị ứng, không xem hồ sơ trẻ
  kitchen: ['meal.view', 'meal.manage'],
};

export function roleCan(role: SystemRole, p: Permission): boolean {
  return MATRIX[role]?.includes(p) ?? false;
}

export function permissionsOf(role: SystemRole): Permission[] {
  return [...(MATRIX[role] ?? [])];
}

export const isOwner = (r: SystemRole) => r === 'owner';
