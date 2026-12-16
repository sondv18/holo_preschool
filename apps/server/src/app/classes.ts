// SPDX-License-Identifier: GPL-3.0-or-later
// Lớp theo năm học và độ tuổi (docs/02-dac-ta.md mục 3: BR-01..03).
import type { z } from 'zod';
import type { ClassDto, ClassInput } from '@preschool/shared';
import type { Actor, AppContext } from '../core/context.ts';
import type { Row } from '../db/database.ts';
import { badRequest, conflict, forbidden, notFound } from '../core/errors.ts';
import { uuidv7 } from '../core/ids.ts';
import { requirePerm } from './perm.ts';
import { assertBranch, classScope } from './scope.ts';

const CLASS_SQL = `SELECT c.*, y.name AS year_name, b.name AS branch_name, r.name AS room_name, t.name AS teacher_name, a.name AS assistant_name,
  (SELECT COUNT(*) FROM class_members m JOIN children ch ON ch.id = m.child_id WHERE m.class_id = c.id AND m.to_day IS NULL AND ch.status IN ('active','reserved','pending')) AS enrolled
  FROM classes c JOIN school_years y ON y.id = c.school_year_id JOIN branches b ON b.id = c.branch_id
  LEFT JOIN rooms r ON r.id = c.room_id LEFT JOIN staff t ON t.id = c.teacher_id LEFT JOIN staff a ON a.id = c.assistant_id`;

export function classDto(r: Row): ClassDto {
  return {
    id: r.id,
    code: r.code,
    name: r.name,
    schoolYearId: r.school_year_id,
    schoolYearName: r.year_name,
    branchId: r.branch_id,
    branchName: r.branch_name,
    roomId: r.room_id,
    roomName: r.room_name ?? null,
    ageGroup: r.age_group,
    teacherId: r.teacher_id,
    teacherName: r.teacher_name ?? null,
    assistantId: r.assistant_id,
    assistantName: r.assistant_name ?? null,
    capacity: r.capacity,
    tuition: r.tuition,
    mealPrice: r.meal_price,
    active: !!r.active,
    note: r.note,
    enrolled: r.enrolled,
  };
}

export function listClasses(ctx: AppContext, actor: Actor, q: { yearId?: string; all?: boolean } = {}): ClassDto[] {
  requirePerm(actor, 'class.view');
  const scope = classScope(ctx, actor);
  return ctx.db
    .all<Row>(
      `${CLASS_SQL} WHERE (? IS NULL OR c.branch_id = ?) AND (? IS NULL OR c.school_year_id = ?) AND (? = 1 OR c.active = 1)
       ORDER BY y.from_day DESC, CASE c.age_group WHEN 'nursery' THEN 1 WHEN 'small' THEN 2 WHEN 'medium' THEN 3 ELSE 4 END, c.code COLLATE NOCASE`,
      actor.branchId,
      actor.branchId,
      q.yearId ?? null,
      q.yearId ?? null,
      q.all ? 1 : 0,
    )
    .map(classDto)
    .filter((c) => !scope || scope.includes(c.id));
}

export function loadClass(ctx: AppContext, actor: Actor, id: string): Row {
  const c = ctx.db.get<Row>('SELECT * FROM classes WHERE id = ?', id);
  if (!c) throw notFound('Lớp');
  assertBranch(actor, c.branch_id);
  const scope = classScope(ctx, actor);
  if (scope && !scope.includes(id)) throw forbidden('Lớp không do bạn phụ trách');
  return c;
}

export function getClass(ctx: AppContext, actor: Actor, id: string): ClassDto {
  requirePerm(actor, 'class.view');
  loadClass(ctx, actor, id);
  return classDto(ctx.db.get<Row>(`${CLASS_SQL} WHERE c.id = ?`, id)!);
}

export function saveClass(ctx: AppContext, actor: Actor, id: string | null, i: z.infer<typeof ClassInput>): ClassDto {
  requirePerm(actor, 'class.manage');
  assertBranch(actor, i.branchId);
  if (!ctx.db.get('SELECT 1 FROM school_years WHERE id = ?', i.schoolYearId)) throw notFound('Năm học');
  if (!ctx.db.get('SELECT 1 FROM branches WHERE id = ?', i.branchId)) throw notFound('Cơ sở');
  if (i.roomId && !ctx.db.get('SELECT 1 FROM rooms WHERE id = ? AND branch_id = ?', i.roomId, i.branchId)) throw badRequest('Phòng không thuộc cơ sở này');
  for (const s of [i.teacherId, i.assistantId]) if (s && !ctx.db.get('SELECT 1 FROM staff WHERE id = ?', s)) throw notFound('Giáo viên');
  if (i.teacherId && i.teacherId === i.assistantId) throw badRequest('Giáo viên chính và giáo viên phụ phải khác nhau');
  const now = ctx.now();
  const cid = id ?? uuidv7();
  ctx.db.tx(() => {
    if (ctx.db.get('SELECT 1 FROM classes WHERE code = ? AND id <> ?', i.code, cid)) throw conflict('DUPLICATE_CODE', 'Mã lớp đã có');
    // BR-02: một phòng chỉ cho một lớp đang hoạt động trong cùng năm học
    if (i.roomId && i.active) {
      const other = ctx.db.get<Row>('SELECT code FROM classes WHERE room_id = ? AND school_year_id = ? AND active = 1 AND id <> ?', i.roomId, i.schoolYearId, cid);
      if (other) throw conflict('ROOM_TAKEN', `Phòng đang dùng cho lớp ${other.code}`);
    }
    if (id) {
      const cur = ctx.db.get<Row>('SELECT * FROM classes WHERE id = ?', id);
      if (!cur) throw notFound('Lớp');
      assertBranch(actor, cur.branch_id);
      // BR-01: sĩ số tối đa không nhỏ hơn số trẻ đang xếp
      const n = ctx.db.get<Row>("SELECT COUNT(*) AS n FROM class_members m JOIN children ch ON ch.id = m.child_id WHERE m.class_id = ? AND m.to_day IS NULL AND ch.status IN ('active','reserved','pending')", id)!.n as number;
      if (i.capacity < n) throw conflict('CAPACITY_BELOW', `Lớp đang có ${n} trẻ`);
      ctx.db.run(
        'UPDATE classes SET code=?, name=?, school_year_id=?, branch_id=?, room_id=?, age_group=?, teacher_id=?, assistant_id=?, capacity=?, tuition=?, meal_price=?, active=?, note=?, updated_at=? WHERE id=?',
        i.code,
        i.name,
        i.schoolYearId,
        i.branchId,
        i.roomId,
        i.ageGroup,
        i.teacherId,
        i.assistantId,
        i.capacity,
        i.tuition,
        i.mealPrice,
        i.active ? 1 : 0,
        i.note,
        now,
        id,
      );
      ctx.audit(actor, 'class.update', 'class', id, { before: cur, after: i });
    } else {
      ctx.db.run(
        `INSERT INTO classes(id, code, name, school_year_id, branch_id, room_id, age_group, teacher_id, assistant_id, capacity, tuition, meal_price, active, note, created_by, created_at, updated_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        cid,
        i.code,
        i.name,
        i.schoolYearId,
        i.branchId,
        i.roomId,
        i.ageGroup,
        i.teacherId,
        i.assistantId,
        i.capacity,
        i.tuition,
        i.mealPrice,
        i.active ? 1 : 0,
        i.note,
        actor.userId,
        now,
        now,
      );
      ctx.audit(actor, 'class.create', 'class', cid, i);
    }
  });
  ctx.notify('classes');
  return classDto(ctx.db.get<Row>(`${CLASS_SQL} WHERE c.id = ?`, cid)!);
}

/** Số trẻ đang chiếm chỗ của lớp (BR-01). */
export function occupied(ctx: AppContext, classId: string): number {
  return ctx.db.get<Row>("SELECT COUNT(*) AS n FROM class_members m JOIN children ch ON ch.id = m.child_id WHERE m.class_id = ? AND m.to_day IS NULL AND ch.status IN ('active','reserved','pending')", classId)!
    .n as number;
}
