// SPDX-License-Identifier: GPL-3.0-or-later
// Test nghiệp vụ mầm non theo mã quy tắc trong docs/02-dac-ta.md.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Client, makeApp, setupOwner, type TestApp } from './helpers.ts';

/** Giờ địa phương Việt Nam (UTC+7) → ms UTC. */
const at = (day: string, hm: string) => Date.parse(`${day}T${hm}:00+07:00`);

describe('HOLO Preschool — nghiệp vụ', () => {
  let clock = at('2026-12-01', '07:00');
  let t: TestApp;
  let owner: Client;
  let teacher: Client;
  let office: Client;
  let cashier: Client;
  let kitchen: Client;
  const id: Record<string, string> = {};

  /** Đồng hồ nhảy xa thì phiên hết hạn: đăng nhập lại mọi tài khoản. */
  const relogin = async () => {
    await owner.login('owner', 'owner12345');
    for (const [c, u] of [[teacher, 'gvchoi'], [office, 'vanphong'], [cashier, 'ketoan'], [kitchen, 'bep']] as const) await c.login(u, 'matkhau123');
  };
  const child = async (name: string, birthDay: string, extra: Record<string, unknown> = {}) => {
    const c = await owner.ok('POST', '/children', { name, gender: 'f', birthDay, ...extra });
    const g = await owner.ok('POST', `/children/${c.id}/guardians`, { name: `Mẹ ${name}`, relation: 'Mẹ', phone: '0912 345 678', isPrimary: true, canPickup: true });
    id[`${name}.mom`] = g.id;
    return c.id as string;
  };

  beforeAll(async () => {
    t = await makeApp(() => clock);
    owner = await setupOwner(t.app);
    await owner.ok('PUT', '/shop', { name: 'Mầm non Hoa Sen', timezone: 'Asia/Ho_Chi_Minh', bankBin: '970436', bankAccountNo: '0011223344', bankAccountName: 'MN HOA SEN' });
    const branch = (await owner.ok('GET', '/branches'))[0].id;
    id.branch = branch;
    const year = await owner.ok('POST', '/school-years', { name: '2026-2027', fromDay: '2026-08-15', toDay: '2027-05-31' });
    for (const [u, role] of [
      ['gvchoi', 'teacher'],
      ['gvla', 'teacher'],
      ['vanphong', 'office'],
      ['ketoan', 'cashier'],
      ['bep', 'kitchen'],
    ] as const)
      id[u] = (await owner.ok('POST', '/users', { username: u, fullName: u, role, password: 'matkhau123' })).id;
    id.tChoi = (await owner.ok('POST', '/staff', { name: 'Cô Lan', userId: id.gvchoi })).id;
    id.tLa = (await owner.ok('POST', '/staff', { name: 'Cô Mai', userId: id.gvla })).id;
    const cls = (code: string, ageGroup: string, teacherId: string, capacity: number) =>
      owner.ok('POST', '/classes', { code, name: code, schoolYearId: year.id, branchId: branch, ageGroup, teacherId, capacity, tuition: 3_000_000, mealPrice: 30_000 });
    id.choi = (await cls('Chồi 1', 'medium', id.tChoi, 2)).id;
    id.la = (await cls('Lá 1', 'large', id.tLa, 10)).id;
    id.an = await child('Nguyễn Bảo An', '2022-03-01', { allergies: ['Tôm'], allergyNote: 'Nổi mẩn khi ăn tôm' });
    id.binh = await child('Trần Gia Bình', '2022-05-10');
    id.chi = await child('Lê Minh Chi', '2021-06-01');
    teacher = new Client(t.app);
    await teacher.login('gvchoi', 'matkhau123');
    office = new Client(t.app);
    await office.login('vanphong', 'matkhau123');
    cashier = new Client(t.app);
    await cashier.login('ketoan', 'matkhau123');
    kitchen = new Client(t.app);
    await kitchen.login('bep', 'matkhau123');
  });
  afterAll(async () => {
    await t.app.close();
  });

  it('BR-01 xếp lớp chặn khi đủ sĩ số; BR-03 lệch độ tuổi chỉ cảnh báo', async () => {
    const a = await owner.ok('POST', `/children/${id.an}/place`, { classId: id.choi, fromDay: '2026-12-01' });
    expect(a.warning).toBeNull();
    expect(a.child.status).toBe('active');
    // Bình vào giữa tháng
    await owner.ok('POST', `/children/${id.binh}/place`, { classId: id.choi, fromDay: '2026-12-14' });
    const full = await owner.req('POST', `/children/${id.chi}/place`, { classId: id.choi, fromDay: '2026-12-01' });
    expect(full.statusCode).toBe(409);
    expect(full.json().code).toBe('CLASS_FULL');
    // Chi 66 tháng vào lớp Lá: đúng tuổi
    expect((await owner.ok('POST', `/children/${id.chi}/place`, { classId: id.la, fromDay: '2026-12-01' })).warning).toBeNull();
    const again = await owner.req('POST', `/children/${id.chi}/place`, { classId: id.la, fromDay: '2026-12-01' });
    expect(again.json().code).toBe('ALREADY_PLACED');
    const baby = await child('Bé Nhỏ', '2025-01-01');
    expect((await owner.ok('POST', `/children/${baby}/place`, { classId: id.la, fromDay: '2026-12-01' })).warning).toContain('lệch độ tuổi');
    id.baby = baby;
    // Sĩ số tối đa không nhỏ hơn số trẻ đang xếp
    const cur = await owner.ok('GET', `/classes/${id.choi}`);
    expect((await owner.req('PUT', `/classes/${id.choi}`, { ...cur, capacity: 1 })).json().code).toBe('CAPACITY_BELOW');
  });

  it('BR-04 mã trẻ tự cấp, tìm không dấu theo tên / SĐT phụ huynh', async () => {
    const list = await owner.ok('GET', '/children?q=bao an');
    expect(list.map((c: { name: string }) => c.name)).toEqual(['Nguyễn Bảo An']);
    expect(list[0].code).toMatch(/^TR\d{5}$/);
    expect((await owner.ok('GET', '/children?q=0912345678')).length).toBeGreaterThanOrEqual(3);
  });

  it('BR-05 chỉ người có quyền mới thêm người đón; thay đổi ghi nhật ký', async () => {
    const payload = { name: 'Người lạ', relation: 'Chú', phone: '0900000000', canPickup: true };
    expect((await teacher.req('POST', `/children/${id.an}/guardians`, payload)).statusCode).toBe(403);
    const ba = await office.ok('POST', `/children/${id.an}/guardians`, { name: 'Bố An', relation: 'Bố', phone: '0900111222', canPickup: true });
    id['an.dad'] = ba.id;
    id['an.aunt'] = (await office.ok('POST', `/children/${id.an}/guardians`, { name: 'Dì Hoa', relation: 'Dì', canPickup: true, validUntil: '2026-11-30' })).id;
    id['an.grandpa'] = (await office.ok('POST', `/children/${id.an}/guardians`, { name: 'Ông nội', relation: 'Ông', canPickup: false })).id;
    const audit = await owner.ok('GET', '/audit?from=2026-11-30&to=2026-12-02&action=guardian.create');
    expect(audit.length).toBeGreaterThanOrEqual(3);
  });

  it('BR-06 / BR-30 giáo viên chỉ thấy trẻ lớp mình; kế toán, bếp không xem hồ sơ; mở hồ sơ ghi nhật ký truy cập', async () => {
    const mine = await teacher.ok('GET', '/children');
    expect(mine.map((c: { id: string }) => c.id).sort()).toEqual([id.an, id.binh].sort());
    expect(mine[0].balance).toBeNull();
    expect((await teacher.req('GET', `/children/${id.chi}`)).statusCode).toBe(403);
    expect((await teacher.req('GET', `/classes/${id.la}`)).statusCode).toBe(403);
    const d = await teacher.ok('GET', `/children/${id.an}`);
    expect(d.totals).toBeNull();
    expect(d.charges).toEqual([]);
    expect((await cashier.req('GET', `/children/${id.an}`)).statusCode).toBe(403);
    expect((await kitchen.req('GET', `/children/${id.an}`)).statusCode).toBe(403);
    const log = await owner.ok('GET', '/audit?from=2026-11-30&to=2026-12-02&action=child.view');
    expect(log.some((a: { entityId: string; user: string }) => a.entityId === id.an && a.user === 'gvchoi')).toBe(true);
  });

  it('BR-07 điểm danh đến: không ngày chưa tới, không trẻ ngoài lớp; BR-08 đã đến thì không đánh nghỉ', async () => {
    expect((await teacher.req('POST', '/attendance/in', { childId: id.an, day: '2026-12-02' })).statusCode).toBe(422);
    expect((await teacher.req('POST', '/attendance/in', { childId: id.chi })).statusCode).toBe(403);
    // Bình vào lớp từ 14/12
    expect((await teacher.req('POST', '/attendance/in', { childId: id.binh })).json().code).toBe('NOT_IN_CLASS');
    await teacher.ok('POST', '/attendance/in', { childId: id.an, broughtBy: 'Mẹ' });
    expect((await teacher.req('POST', '/attendance/in', { childId: id.an })).json().code).toBe('ALREADY_IN');
    expect((await teacher.req('POST', '/attendance/absent', { childId: id.an })).json().code).toBe('ALREADY_IN');
    const r = await teacher.ok('GET', `/attendance?classId=${id.choi}`);
    expect(r.items).toHaveLength(1);
    expect(r.items[0].state).toBe('present');
  });

  it('BR-09 chỉ giao trẻ cho người được ủy quyền, còn hạn; ghi giờ và người đón', async () => {
    clock = at('2026-12-01', '17:00');
    await relogin();
    const opts = await teacher.ok('GET', `/attendance/pickup/${id.an}`);
    expect(opts.find((o: { id: string }) => o.id === id['an.grandpa']).blocked).toContain('Không được ủy quyền');
    expect(opts.find((o: { id: string }) => o.id === id['an.aunt']).blocked).toContain('hết hạn');
    for (const g of [id['an.grandpa'], id['an.aunt'], id['Trần Gia Bình.mom']]) {
      const r = await teacher.req('POST', '/attendance/out', { childId: id.an, guardianId: g });
      expect(r.statusCode).toBe(409);
      expect(r.json().code).toBe('PICKUP_NOT_AUTHORIZED');
    }
    const ok = await teacher.ok('POST', '/attendance/out', { childId: id.an, guardianId: id['an.dad'] });
    expect(ok).toEqual({ lateMinutes: 0, lateFee: 0 });
    expect((await teacher.req('POST', '/attendance/out', { childId: id.an, guardianId: id['an.dad'] })).json().code).toBe('ALREADY_OUT');
    const it0 = (await teacher.ok('GET', `/attendance?classId=${id.choi}`)).items[0];
    expect(it0).toMatchObject({ state: 'out', pickupName: 'Bố An', pickupRelation: 'Bố' });
    expect(it0.checkOutAt).toBe(clock);
    const denied = await owner.ok('GET', '/audit?from=2026-11-30&to=2026-12-02&action=pickup.denied');
    expect(denied.length).toBe(3);
  });

  it('BR-10 đón muộn tính phí theo khối phút vào kỳ tháng sau; BR-11 hủy lượt điểm danh hủy luôn phí', async () => {
    clock = at('2026-12-02', '07:30');
    await relogin();
    await teacher.ok('POST', '/attendance/in', { childId: id.an });
    clock = at('2026-12-02', '17:45'); // muộn 30 phút sau 17:15
    await relogin();
    const r = await teacher.ok('POST', '/attendance/out', { childId: id.an, guardianId: id['Nguyễn Bảo An.mom'] });
    expect(r).toEqual({ lateMinutes: 30, lateFee: 40_000 });
    const late = (await owner.ok('GET', `/children/${id.an}`)).charges.find((c: { kind: string }) => c.kind === 'late');
    expect(late).toMatchObject({ net: 40_000, period: '2027-01', status: 'open' });
    expect((await teacher.req('POST', '/attendance/undo', { childId: id.an, day: '2026-12-02', reason: 'Nhầm' })).statusCode).toBe(403);
    await owner.ok('POST', '/attendance/undo', { childId: id.an, day: '2026-12-02', reason: 'Bấm nhầm giờ về' });
    expect((await owner.ok('GET', `/children/${id.an}`)).charges.find((c: { kind: string }) => c.kind === 'late').status).toBe('void');
    // Điểm danh lại cho đúng (đón đúng giờ)
    await owner.ok('POST', '/attendance/in', { childId: id.an, day: '2026-12-02' });
  });

  it('BR-12 / BR-13 báo nghỉ kịp giờ chốt là nghỉ có báo; báo muộn là nghỉ không báo', async () => {
    clock = at('2026-12-02', '20:00');
    await relogin();
    // Báo trước cho 03 và 04/12
    const l = await teacher.ok('POST', `/children/${id.an}/leaves`, { fromDay: '2026-12-03', toDay: '2026-12-04', reason: 'Bé sốt', source: 'Mẹ gọi điện' });
    expect(l.onTime).toBe(true);
    expect((await teacher.req('POST', `/children/${id.an}/leaves`, { fromDay: '2026-12-04', toDay: '2026-12-04', reason: 'x' })).json().code).toBe('LEAVE_OVERLAP');
    clock = at('2026-12-03', '08:00');
    await relogin();
    const r = await teacher.ok('GET', `/attendance?classId=${id.choi}`);
    expect(r.items[0]).toMatchObject({ state: 'notice', leaveReason: 'Bé sốt' });
    // Báo muộn (sau 08:30) cho ngày 07/12
    clock = at('2026-12-07', '09:00');
    await relogin();
    const late = await teacher.ok('POST', `/children/${id.an}/leaves`, { fromDay: '2026-12-07', toDay: '2026-12-07', reason: 'Ngủ dậy muộn' });
    expect(late.onTime).toBe(false);
    expect((await teacher.ok('GET', `/attendance?classId=${id.choi}`)).items[0].state).toBe('absent');
  });

  it('BR-14 báo ăn theo điểm danh; BR-15 thực đơn tuần; BR-16 cảnh báo dị ứng', async () => {
    clock = at('2026-12-08', '07:00');
    await relogin();
    expect((await teacher.req('PUT', '/menu', { from: '2026-12-07', items: [] })).statusCode).toBe(403);
    const menu = await kitchen.ok('PUT', '/menu', {
      from: '2026-12-07',
      items: [
        { day: '2026-12-08', slot: 'breakfast', dish: 'Cháo tôm bí đỏ', allergens: [] },
        { day: '2026-12-08', slot: 'lunch', dish: 'Cơm, thịt kho trứng', allergens: ['trứng'] },
        { day: '2026-12-09', slot: 'lunch', dish: 'Bún bò', allergens: [] },
      ],
    });
    expect(menu).toHaveLength(3);
    expect((await kitchen.req('PUT', '/menu', { from: '2026-12-07', items: [{ day: '2026-12-20', slot: 'lunch', dish: 'X' }] })).statusCode).toBe(422);
    const m = await kitchen.ok('GET', '/meals?day=2026-12-08');
    const choi = m.classes.find((c: { classId: string }) => c.classId === id.choi);
    expect(choi).toMatchObject({ enrolled: 1, pending: 1, meals: 1 });
    expect(m.warnings[0]).toMatchObject({ childName: 'Nguyễn Bảo An', className: 'Chồi 1' });
    expect(m.warnings[0].dishes).toEqual([{ slot: 'breakfast', dish: 'Cháo tôm bí đỏ', allergen: 'Tôm' }]);
    // Báo nghỉ kịp giờ → không tính suất, không cảnh báo
    await teacher.ok('POST', `/children/${id.an}/leaves`, { fromDay: '2026-12-08', toDay: '2026-12-08', reason: 'Đi khám' });
    const m2 = await kitchen.ok('GET', '/meals?day=2026-12-08');
    expect(m2.classes.find((c: { classId: string }) => c.classId === id.choi)).toMatchObject({ notice: 1, meals: 0 });
    expect(m2.warnings.find((w: { childId: string }) => w.childId === id.an)).toBeUndefined();
  });

  it('BR-17 lập phí tháng: học phí theo tỷ lệ ngày học, tiền ăn theo ngày, phụ phí; không lập trùng', async () => {
    const bus = await owner.ok('POST', '/services', { name: 'Xe đưa đón', kind: 'bus', amount: 500_000 });
    await owner.ok('POST', '/services', { name: 'Đồ dùng học tập', kind: 'supply', amount: 100_000, applyAll: true });
    await cashier.ok('POST', `/fees/children/${id.binh}/services`, { serviceId: bus.id, fromPeriod: '2026-12' });
    const g = await cashier.ok('POST', '/fees/monthly', { period: '2026-12' });
    expect(g.children).toBe(4);
    const an = (await cashier.ok('GET', `/fees/children/${id.an}`)).charges;
    expect(an.find((c: { kind: string }) => c.kind === 'tuition')).toMatchObject({ qty: 23, net: 3_000_000 });
    expect(an.find((c: { kind: string }) => c.kind === 'meal')).toMatchObject({ qty: 23, net: 690_000 });
    expect(an.find((c: { kind: string }) => c.kind === 'service').net).toBe(100_000);
    const binh = (await cashier.ok('GET', `/fees/children/${id.binh}`)).charges;
    // Vào lớp 14/12: 14 / 23 ngày học
    expect(binh.find((c: { kind: string }) => c.kind === 'tuition')).toMatchObject({ qty: 14, net: 1_826_087 });
    expect(binh.filter((c: { kind: string }) => c.kind === 'service').map((c: { net: number }) => c.net).sort()).toEqual([100_000, 500_000]);
    expect((await cashier.ok('POST', '/fees/monthly', { period: '2026-12' })).created).toBe(0);
  });

  it('BR-20 / BR-21 miễn giảm theo kỳ; vượt mức cần quản lý', async () => {
    expect((await office.req('POST', '/fees/discounts', { childId: id.an, kind: 'percent', value: 20, reason: 'Con thứ hai', fromPeriod: '2027-01' })).statusCode).toBe(403);
    await office.ok('POST', '/fees/discounts', { childId: id.an, kind: 'percent', value: 10, reason: 'Con nhân viên', fromPeriod: '2027-01' });
    expect((await office.req('POST', '/fees/discounts', { childId: id.an, kind: 'percent', value: 5, reason: '' })).statusCode).toBe(422);
  });

  it('BR-18 / BR-19 phiếu tháng sau hoàn tiền ăn ngày nghỉ có báo và giảm trừ học phí theo chính sách', async () => {
    const pol = await owner.ok('GET', '/policy');
    await owner.ok('PUT', '/policy', { ...pol, leaveDeductMinDays: 2, leaveDeductPercent: 50 });
    clock = at('2027-01-04', '07:00');
    await relogin();
    await cashier.ok('POST', '/fees/monthly', { period: '2027-01' });
    const ch = (await cashier.ok('GET', `/fees/children/${id.an}`)).charges.filter((c: { period: string }) => c.period === '2027-01');
    // Nghỉ có báo 03, 04, 08/12 (07/12 báo muộn không hoàn)
    expect(ch.find((c: { kind: string }) => c.kind === 'meal_refund')).toMatchObject({ qty: 3, net: -90_000 });
    expect(ch.find((c: { kind: string }) => c.kind === 'tuition_refund')).toMatchObject({ qty: 3, net: -195_652 });
    // Miễn giảm 10% học phí tháng 1 (21 ngày học)
    expect(ch.find((c: { kind: string }) => c.kind === 'tuition')).toMatchObject({ amount: 3_000_000, discount: 300_000, net: 2_700_000 });
    await owner.ok('PUT', '/policy', pol);
  });

  it('BR-25 phiếu báo phí: nợ cũ + khoản kỳ này, mã VietQR đúng số phải nộp', async () => {
    const n = await cashier.ok('GET', `/fees/notice/${id.an}?period=2027-01`);
    expect(n.previousBalance).toBe(3_000_000 + 690_000 + 100_000);
    expect(n.periodTotal).toBe(n.lines.reduce((a: number, l: { net: number }) => a + l.net, 0));
    expect(n.totalDue).toBe(n.previousBalance + n.periodTotal);
    expect(n.qrPayload).toContain('0011223344');
    expect(n.transferContent).toMatch(/^TR\d{5} HP 202701$/);
  });

  it('BR-26 / BR-27 thu từng phần, gửi trùng không thu hai lần', async () => {
    const before = (await cashier.ok('GET', `/fees/children/${id.an}`)).totals.balance;
    const p1 = await cashier.ok('POST', '/fees/receipts', { clientKey: 'k-an-00000001', childId: id.an, amount: 2_000_000, method: 'cash' });
    const p2 = await cashier.ok('POST', '/fees/receipts', { clientKey: 'k-an-00000001', childId: id.an, amount: 2_000_000, method: 'cash' });
    expect(p2.id).toBe(p1.id);
    expect(p1.code).toMatch(/^PT\d{6}\d{3}$/);
    expect((await cashier.ok('GET', `/fees/children/${id.an}`)).totals.balance).toBe(before - 2_000_000);
  });

  it('BR-28 phiếu thu đã kiểm két không hủy được; BR-29 hoàn tiền chỉ khi dư', async () => {
    const p = await cashier.ok('POST', '/fees/receipts', { clientKey: 'k-binh-0000001', childId: id.binh, amount: 100_000 });
    expect((await cashier.req('POST', `/fees/payments/${p.id}/void`, { reason: 'x' })).statusCode).toBe(403);
    await cashier.ok('POST', '/cash/count', { day: '2027-01-04', counted: 2_100_000 });
    expect((await owner.req('POST', `/fees/payments/${p.id}/void`, { reason: 'Thu nhầm' })).json().code).toBe('DAY_CLOSED');
    expect((await owner.req('POST', '/fees/refunds', { clientKey: 'k-ref-0000001', childId: id.binh, amount: 1000, reason: 'x' })).json().code).toBe('NO_CREDIT');
  });

  it('BR-24 bảo lưu: không điểm danh, không lập phí ngày bảo lưu; đi học lại', async () => {
    clock = at('2027-01-05', '07:00');
    await relogin();
    await office.ok('POST', `/children/${id.binh}/reserve`, { from: '2027-02-01', until: '2027-02-14', reason: 'Về quê' });
    clock = at('2027-02-02', '07:00');
    await relogin();
    expect((await teacher.ok('GET', `/attendance?classId=${id.choi}`)).items.map((i: { childId: string }) => i.childId)).not.toContain(id.binh);
    expect((await teacher.req('POST', '/attendance/in', { childId: id.binh })).json().code).toBe('RESERVED');
    await cashier.ok('POST', '/fees/monthly', { period: '2027-02' });
    const t2 = (await cashier.ok('GET', `/fees/children/${id.binh}`)).charges.find((c: { kind: string; period: string }) => c.kind === 'tuition' && c.period === '2027-02');
    // Tháng 2/2027: 20 ngày học, bảo lưu 01–14/2 = 10 ngày → tính 10 ngày
    expect(t2).toMatchObject({ qty: 10, net: 1_500_000 });
    await office.ok('POST', `/children/${id.binh}/resume`, { day: '2027-02-08' });
    expect((await owner.ok('GET', `/children/${id.binh}`)).pauses[0]).toMatchObject({ fromDay: '2027-02-01', untilDay: '2027-02-07' });
    // Đi học lại sớm: quyết toán tháng 3 chỉ giảm trừ những ngày còn bảo lưu (đã tính sẵn khi lập phí)
    expect((await owner.ok('GET', `/children/${id.binh}`)).child.status).toBe('active');
  });

  it('BR-23 chuyển lớp: kiểm sĩ số lớp mới, từ ngày chuyển thuộc lớp mới', async () => {
    clock = at('2027-02-15', '07:00');
    await relogin();
    const r = await office.ok('POST', `/children/${id.binh}/transfer`, { toClassId: id.la, day: '2027-02-15', reason: 'Lên lớp theo tuổi' });
    expect(r.warning).toContain('lệch độ tuổi');
    const d = await owner.ok('GET', `/children/${id.binh}`);
    expect(d.members[0]).toMatchObject({ classId: id.la, fromDay: '2027-02-15', toDay: null });
    expect(d.members[1]).toMatchObject({ classId: id.choi, toDay: '2027-02-14' });
    // Giáo viên Chồi không còn thấy Bình
    expect((await teacher.req('GET', `/children/${id.binh}`)).statusCode).toBe(403);
  });

  it('BR-22 thôi học: ghi có học phí ngày còn lại × tỷ lệ hoàn và tiền ăn ngày còn lại', async () => {
    clock = at('2027-02-15', '09:00');
    await relogin();
    // Chi học Lá 1 từ 01/12, tháng 2 đã lập: 20 ngày; thôi học từ 15/02 → còn 10 ngày (15–26/02)
    expect((await office.req('POST', `/children/${id.chi}/withdraw`, { day: '2027-02-15', reason: 'Chuyển trường' })).statusCode).toBe(403);
    const pol = await owner.ok('GET', '/policy');
    await owner.ok('PUT', '/policy', { ...pol, refundPercent: 50 });
    const r = await owner.ok('POST', `/children/${id.chi}/withdraw`, { day: '2027-02-15', reason: 'Chuyển trường' });
    // học phí 3.000.000 × 10/20 × 50% = 750.000; tiền ăn 10 × 30.000 = 300.000
    expect(r.credit).toBe(1_050_000);
    const d = await owner.ok('GET', `/children/${id.chi}`);
    expect(d.child.status).toBe('withdrawn');
    expect(d.charges.filter((c: { kind: string }) => c.kind === 'credit').map((c: { net: number }) => c.net).sort((a: number, b: number) => a - b)).toEqual([-750_000, -300_000]);
    expect((await owner.req('POST', `/children/${id.chi}/withdraw`, { day: '2027-02-16', reason: 'x' })).json().code).toBe('ALREADY_ENDED');
    await owner.ok('PUT', '/policy', pol);
  });

  it('BR-32 sổ liên lạc, sức khỏe, sự cố ghi người ghi; giáo viên chỉ lớp mình', async () => {
    clock = at('2027-02-16', '16:00');
    await relogin();
    await teacher.ok('PUT', '/notes', { childId: id.an, day: '2027-02-16', meal: 'all', nap: 'good', comment: 'Bé ngoan' });
    await teacher.ok('PUT', '/notes', { childId: id.an, day: '2027-02-16', meal: 'little', nap: 'good', comment: 'Bé ăn ít' });
    expect((await teacher.req('PUT', '/notes', { childId: id.binh, day: '2027-02-16' })).statusCode).toBe(403);
    expect((await teacher.req('PUT', '/notes', { childId: id.an, day: '2027-02-17' })).statusCode).toBe(422);
    await teacher.ok('POST', `/children/${id.an}/health`, { day: '2027-02-16', weightKg: 17.4, heightCm: 105.5 });
    await teacher.ok('POST', '/incidents', { childId: id.an, day: '2027-02-16', time: '10:15', kind: 'Té ngã', description: 'Trầy đầu gối', action: 'Sát trùng', parentInformed: true });
    const d = await owner.ok('GET', `/children/${id.an}`);
    expect(d.notes).toHaveLength(1);
    expect(d.notes[0]).toMatchObject({ meal: 'little', comment: 'Bé ăn ít', by: 'gvchoi' });
    expect(d.health[0]).toMatchObject({ weightKg: 17.4, heightCm: 105.5 });
    expect(d.incidents[0]).toMatchObject({ kind: 'Té ngã', parentInformed: true });
  });

  it('BR-33 báo cáo: chuyên cần, suất ăn, đón muộn, công nợ; xuất Excel', async () => {
    const r = await owner.ok('GET', '/reports?from=2026-12-01&to=2026-12-31');
    expect(r.attendance.present).toBeGreaterThanOrEqual(2);
    expect(r.attendance.notice).toBe(3);
    expect(r.meals.served).toBe(r.attendance.present);
    expect(r.debtTotal).toBeGreaterThan(0);
    expect((await teacher.req('GET', '/reports?from=2026-12-01&to=2026-12-31')).statusCode).toBe(403);
    const x = await owner.req('GET', '/children/export');
    expect(x.statusCode).toBe(200);
    expect(x.headers['content-type']).toContain('spreadsheetml');
  });
});
