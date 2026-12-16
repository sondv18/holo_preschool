// SPDX-License-Identifier: GPL-3.0-or-later
// Danh mục: cơ sở, phòng, năm học, phụ phí, nhân sự / giáo viên (docs/02-dac-ta.md mục 2).
import type { z } from 'zod';
import type { BranchDto, BranchInput, RoomDto, RoomInput, SchoolYearDto, SchoolYearInput, ServiceDto, ServiceInput, StaffDto, StaffInput } from '@preschool/shared';
import type { Actor, AppContext } from '../core/context.ts';
import type { Row } from '../db/database.ts';
import { badRequest, notFound } from '../core/errors.ts';
import { uuidv7 } from '../core/ids.ts';
import { requirePerm } from './perm.ts';
import { shopDay } from './shop.ts';
import { setSalary } from './payroll.ts';
import { assertBranch } from './scope.ts';

const b = (v: boolean) => (v ? 1 : 0);

// ---------- cơ sở
const branchDto = (r: Row): BranchDto => ({ id: r.id, name: r.name, address: r.address, active: !!r.active });
export function listBranches(ctx: AppContext): BranchDto[] {
  return ctx.db.all<Row>('SELECT * FROM branches ORDER BY active DESC, created_at').map(branchDto);
}
export function saveBranch(ctx: AppContext, actor: Actor, id: string | null, i: z.infer<typeof BranchInput>): BranchDto {
  requirePerm(actor, 'catalog.manage');
  assertBranch(actor, id);
  const bid = id ?? uuidv7();
  ctx.db.tx(() => {
    if (id) {
      if (!ctx.db.run('UPDATE branches SET name=?, address=?, active=? WHERE id=?', i.name, i.address, b(i.active), id).changes) throw notFound('Cơ sở');
    } else ctx.db.run('INSERT INTO branches(id, name, address, active, created_at) VALUES (?,?,?,?,?)', bid, i.name, i.address, b(i.active), ctx.now());
    ctx.audit(actor, id ? 'branch.update' : 'branch.create', 'branch', bid, i);
  });
  ctx.notify('catalog');
  return branchDto(ctx.db.get<Row>('SELECT * FROM branches WHERE id = ?', bid)!);
}

// ---------- phòng
const roomDto = (r: Row): RoomDto => ({ id: r.id, branchId: r.branch_id, branchName: r.branch_name ?? '', name: r.name, capacity: r.capacity, active: !!r.active });
export function listRooms(ctx: AppContext, actor: Actor): RoomDto[] {
  return ctx.db
    .all<Row>(
      `SELECT r.*, b.name AS branch_name FROM rooms r JOIN branches b ON b.id = r.branch_id
       WHERE (? IS NULL OR r.branch_id = ?) ORDER BY r.active DESC, b.created_at, r.name COLLATE NOCASE`,
      actor.branchId,
      actor.branchId,
    )
    .map(roomDto);
}
export function saveRoom(ctx: AppContext, actor: Actor, id: string | null, i: z.infer<typeof RoomInput>): RoomDto {
  requirePerm(actor, 'catalog.manage');
  assertBranch(actor, i.branchId);
  if (!ctx.db.get('SELECT 1 FROM branches WHERE id = ?', i.branchId)) throw notFound('Cơ sở');
  const rid = id ?? uuidv7();
  ctx.db.tx(() => {
    if (id) {
      const cur = ctx.db.get<Row>('SELECT * FROM rooms WHERE id = ?', id);
      if (!cur) throw notFound('Phòng');
      assertBranch(actor, cur.branch_id);
      ctx.db.run('UPDATE rooms SET branch_id=?, name=?, capacity=?, active=? WHERE id=?', i.branchId, i.name, i.capacity, b(i.active), id);
    } else ctx.db.run('INSERT INTO rooms(id, branch_id, name, capacity, active, created_at) VALUES (?,?,?,?,?,?)', rid, i.branchId, i.name, i.capacity, b(i.active), ctx.now());
    ctx.audit(actor, id ? 'room.update' : 'room.create', 'room', rid, i);
  });
  ctx.notify('catalog');
  return roomDto(ctx.db.get<Row>('SELECT r.*, b.name AS branch_name FROM rooms r JOIN branches b ON b.id = r.branch_id WHERE r.id = ?', rid)!);
}

// ---------- năm học
const yearDto = (r: Row): SchoolYearDto => ({ id: r.id, name: r.name, fromDay: r.from_day, toDay: r.to_day, active: !!r.active });
export function listYears(ctx: AppContext): SchoolYearDto[] {
  return ctx.db.all<Row>('SELECT * FROM school_years ORDER BY from_day DESC').map(yearDto);
}
export function saveYear(ctx: AppContext, actor: Actor, id: string | null, i: z.infer<typeof SchoolYearInput>): SchoolYearDto {
  requirePerm(actor, 'class.manage');
  const yid = id ?? uuidv7();
  ctx.db.tx(() => {
    if (id) {
      if (!ctx.db.run('UPDATE school_years SET name=?, from_day=?, to_day=?, active=? WHERE id=?', i.name, i.fromDay, i.toDay, b(i.active), id).changes) throw notFound('Năm học');
    } else ctx.db.run('INSERT INTO school_years(id, name, from_day, to_day, active, created_at) VALUES (?,?,?,?,?,?)', yid, i.name, i.fromDay, i.toDay, b(i.active), ctx.now());
    ctx.audit(actor, id ? 'year.update' : 'year.create', 'school_year', yid, i);
  });
  ctx.notify('catalog');
  return yearDto(ctx.db.get<Row>('SELECT * FROM school_years WHERE id = ?', yid)!);
}

// ---------- phụ phí
export const serviceDto = (r: Row): ServiceDto => ({ id: r.id, name: r.name, kind: r.kind, amount: r.amount, cycle: r.cycle, applyAll: !!r.apply_all, active: !!r.active });
export function listServices(ctx: AppContext): ServiceDto[] {
  return ctx.db.all<Row>('SELECT * FROM services ORDER BY active DESC, kind, name COLLATE NOCASE').map(serviceDto);
}
/** Đổi đơn giá phụ phí không đổi các khoản đã lập. */
export function saveService(ctx: AppContext, actor: Actor, id: string | null, i: z.infer<typeof ServiceInput>): ServiceDto {
  requirePerm(actor, 'catalog.manage');
  const now = ctx.now();
  const sid = id ?? uuidv7();
  ctx.db.tx(() => {
    if (id) {
      if (!ctx.db.run('UPDATE services SET name=?, kind=?, amount=?, cycle=?, apply_all=?, active=?, updated_at=? WHERE id=?', i.name, i.kind, i.amount, i.cycle, b(i.applyAll), b(i.active), now, id).changes)
        throw notFound('Khoản phí');
    } else
      ctx.db.run('INSERT INTO services(id, name, kind, amount, cycle, apply_all, active, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?)', sid, i.name, i.kind, i.amount, i.cycle, b(i.applyAll), b(i.active), now, now);
    ctx.audit(actor, id ? 'service.update' : 'service.create', 'service', sid, i);
  });
  ctx.notify('catalog');
  return serviceDto(ctx.db.get<Row>('SELECT * FROM services WHERE id = ?', sid)!);
}

// ---------- nhân sự
export const staffDto = (r: Row): StaffDto => ({
  id: r.id,
  name: r.name,
  phone: r.phone,
  userId: r.user_id,
  isTeacher: !!r.is_teacher,
  sort: r.sort,
  active: !!r.active,
});
/** Ai đăng nhập cũng xem được danh sách (để chọn giáo viên lớp). */
export function listStaff(ctx: AppContext): StaffDto[] {
  return ctx.db.all<Row>('SELECT * FROM staff ORDER BY active DESC, sort, name COLLATE NOCASE').map(staffDto);
}
export function saveStaff(ctx: AppContext, actor: Actor, id: string | null, i: z.infer<typeof StaffInput>): StaffDto {
  requirePerm(actor, 'catalog.manage');
  if (i.userId) {
    if (!ctx.db.get('SELECT 1 FROM users WHERE id = ?', i.userId)) throw badRequest('Tài khoản không tồn tại');
    if (ctx.db.get('SELECT 1 FROM staff WHERE user_id = ? AND id <> ?', i.userId, id ?? '')) throw badRequest('Tài khoản này đã gắn với nhân sự khác');
  }
  const now = ctx.now();
  const sid = id ?? uuidv7();
  ctx.db.tx(() => {
    if (id) {
      const cur = ctx.db.get<Row>('SELECT * FROM staff WHERE id = ?', id);
      if (!cur) throw notFound('Nhân sự');
      ctx.db.run(
        'UPDATE staff SET name=?, phone=?, user_id=?, is_teacher=?, sort=?, active=?, updated_at=? WHERE id=?',
        i.name,
        i.phone,
        i.userId,
        b(i.isTeacher),
        i.sort,
        b(i.active),
        now,
        id,
      );
      // Cho nghỉ việc: thôi tính lương cứng từ hôm nay
      if (!i.active && cur.active) setSalary(ctx, actor, id, shopDay(ctx), 0);
    } else
      ctx.db.run(
        'INSERT INTO staff(id, name, phone, user_id, is_teacher, sort, active, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?)',
        sid,
        i.name,
        i.phone,
        i.userId,
        b(i.isTeacher),
        i.sort,
        b(i.active),
        now,
        now,
      );
    ctx.audit(actor, id ? 'staff.update' : 'staff.create', 'staff', sid, i);
  });
  ctx.notify('catalog');
  return staffDto(ctx.db.get<Row>('SELECT * FROM staff WHERE id = ?', sid)!);
}
