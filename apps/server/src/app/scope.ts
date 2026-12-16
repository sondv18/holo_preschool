// SPDX-License-Identifier: GPL-3.0-or-later
// Phạm vi dữ liệu: theo cơ sở (BR-31) và giáo viên chỉ thấy trẻ lớp mình phụ trách (BR-30).
import { roleCan } from '@preschool/shared';
import type { Actor, AppContext } from '../core/context.ts';
import type { Row } from '../db/database.ts';
import { forbidden } from '../core/errors.ts';

/** Cơ sở bị giới hạn của tài khoản; null = mọi cơ sở. */
export const branchOf = (actor: Actor): string | null => actor.branchId;

export function assertBranch(actor: Actor, branchId: string | null | undefined): void {
  if (actor.branchId && branchId && branchId !== actor.branchId) throw forbidden('Dữ liệu thuộc cơ sở khác');
}

/** Lớp người xem được: null = mọi lớp (trong cơ sở); ngược lại danh sách id lớp giáo viên phụ trách (chính hoặc phụ). */
export function classScope(ctx: AppContext, actor: Actor): string[] | null {
  // Chỉ vai trò xem lớp mà không xem mọi lớp (giáo viên) bị giới hạn; vai trò khác đã bị chặn bằng quyền
  if (roleCan(actor.role, 'class.view_all') || !roleCan(actor.role, 'class.view')) return null;
  if (!actor.staffId) throw forbidden('Tài khoản chưa gắn với giáo viên nào');
  return ctx.db.all<Row>('SELECT id FROM classes WHERE teacher_id = ? OR assistant_id = ?', actor.staffId, actor.staffId).map((r) => r.id as string);
}

/** Lớp hiện tại của trẻ (lượt xếp lớp đang mở, hoặc gần nhất). */
export function currentClassOf(ctx: AppContext, childId: string): string | null {
  return (ctx.db.get<Row>('SELECT class_id FROM class_members WHERE child_id = ? ORDER BY (to_day IS NULL) DESC, from_day DESC LIMIT 1', childId)?.class_id as string) ?? null;
}

/** Kiểm người xem có được đụng tới dữ liệu của trẻ không (cơ sở + lớp phụ trách). */
export function assertChildScope(ctx: AppContext, actor: Actor, child: Row): void {
  assertBranch(actor, child.branch_id);
  const scope = classScope(ctx, actor);
  if (!scope) return;
  const cls = currentClassOf(ctx, child.id);
  if (!cls || !scope.includes(cls)) throw forbidden('Trẻ không thuộc lớp bạn phụ trách');
}
