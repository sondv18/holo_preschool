// SPDX-License-Identifier: GPL-3.0-or-later
// Dữ liệu mẫu để thử phần mềm, tạo qua API như người dùng thật (không ghi thẳng vào DB).
//   node scripts/seed-demo.mjs http://127.0.0.1:48190 [tệp-tài-khoản]
// Máy chủ chưa thiết lập: script tạo tài khoản chủ (tên PS_SEED_USER, mặc định chutruong; mật khẩu PS_SEED_PASS, trống thì ngẫu nhiên).
// Đã thiết lập: đặt PS_SEED_USER và PS_SEED_PASS là tài khoản chủ.
// Mật khẩu các tài khoản mẫu chỉ ghi vào tệp (mặc định .devdata/tai-khoan-mau.txt), không in ra màn hình.
// CHỈ DÙNG ĐỂ THỬ: đừng chạy trên dữ liệu thật của trường. Tên, ảnh trẻ trong dữ liệu mẫu đều là giả.
import { randomBytes } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const base = (process.argv[2] || 'http://127.0.0.1:48190').replace(/\/$/, '');
const outFile = resolve(process.argv[3] || '.devdata/tai-khoan-mau.txt');
const API = `${base}/api/v1`;
const pw = () => randomBytes(9).toString('base64url');

let cookie = '';
let csrf = '';
async function call(method, path, body) {
  const res = await fetch(API + path, {
    method,
    headers: { 'content-type': 'application/json', cookie, 'x-csrf-token': csrf, origin: base },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) throw new Error(`${method} ${path} → ${res.status} ${text}`);
  const sc = res.headers.get('set-cookie');
  if (sc) cookie = sc.split(';')[0];
  return data;
}
const get = (p) => call('GET', p);
const post = (p, b) => call('POST', p, b ?? {});
const put = (p, b) => call('PUT', p, b ?? {});
const key = () => randomBytes(12).toString('hex');

const accounts = [];
const saveAccounts = () => {
  mkdirSync(dirname(outFile), { recursive: true });
  writeFileSync(
    outFile,
    `Tài khoản mẫu HOLO Preschool (${base}) — CHỈ ĐỂ THỬ, xóa tệp này sau khi dùng.\n\n` + accounts.map(([n, u, p]) => `${n}\n  tên đăng nhập: ${u}\n  mật khẩu: ${p}\n`).join('\n'),
    { mode: 0o600 },
  );
};
const status = await get('/setup/status');
let ownerUser = process.env.PS_SEED_USER;
let ownerPass = process.env.PS_SEED_PASS;
if (!status.setup) {
  ownerUser = ownerUser || 'chutruong';
  ownerPass = ownerPass || pw();
  await post('/setup', { fullName: 'Chủ trường (mẫu)', username: ownerUser, password: ownerPass, setupToken: process.env.PS_SETUP_TOKEN });
  accounts.push(['Chủ trường', ownerUser, ownerPass]);
  saveAccounts();
} else if (!ownerUser || !ownerPass) {
  console.error('Máy chủ đã thiết lập: đặt PS_SEED_USER và PS_SEED_PASS (tài khoản chủ) rồi chạy lại.');
  process.exit(1);
}
const me = await post('/auth/login', { username: ownerUser, password: ownerPass });
csrf = me.csrfToken;
const { day: today } = await get('/today');
const addDays = (d, n) => {
  const x = new Date(`${d}T00:00:00Z`);
  x.setUTCDate(x.getUTCDate() + n);
  return x.toISOString().slice(0, 10);
};

// ---------- trường, phòng, năm học, phụ phí
await put('/shop', { ...(await get('/shop')), name: 'Trường Mầm non HOLO (mẫu)', address: '12 Nguyễn Trãi, Thanh Xuân, Hà Nội', phone: '0243 555 0101' });
const [branch] = await get('/branches');
const rooms = {};
for (const name of ['Phòng Hoa Mai', 'Phòng Hoa Sen', 'Phòng Hoa Cúc', 'Phòng Hoa Lan']) rooms[name] = (await post('/rooms', { branchId: branch.id, name, capacity: 25, active: true })).id;
const y = Number(today.slice(0, 4)) - (Number(today.slice(5, 7)) < 8 ? 1 : 0);
const year = await post('/school-years', { name: `${y}-${y + 1}`, fromDay: `${y}-08-15`, toDay: `${y + 1}-05-31`, active: true });
const svc = async (name, kind, amount, applyAll) => (await post('/services', { name, kind, amount, cycle: 'month', applyAll, active: true })).id;
await svc('Đồ dùng học tập, vệ sinh', 'supply', 150_000, true);
const sBus = await svc('Xe đưa đón', 'bus', 800_000, false);
const sEng = await svc('Tiếng Anh ngoại khóa', 'extra', 300_000, false);

// ---------- nhân sự + tài khoản
const user = async (username, fullName, role) => {
  const password = pw();
  const u = await post('/users', { username, fullName, role, branchId: null, password, active: true });
  accounts.push([fullName, username, password]);
  saveAccounts();
  return u.id;
};
const staff = async (name, phone, isTeacher, userId = null) => (await post('/staff', { name, phone, userId, isTeacher, sort: 0, active: true })).id;
const tLan = await staff('Cô Nguyễn Thu Lan', '0912000111', true, await user('colan', 'Cô Nguyễn Thu Lan', 'teacher'));
const tHa = await staff('Cô Trần Minh Hà', '0912000222', true);
const tMai = await staff('Cô Lê Thị Mai', '0912000333', true);
const tHoa = await staff('Cô Phạm Thanh Hoa', '0912000444', true);
const aBinh = await staff('Bảo mẫu Đỗ Thị Bình', '0912000555', true);
await staff('Vũ Thu Trang', '0912000666', false, await user('vanphong', 'Vũ Thu Trang', 'office'));
await staff('Lê Văn Nam', '0912000777', false, await user('ketoan', 'Lê Văn Nam', 'cashier'));
await staff('Bà Hoàng Thị Tư', '0912000888', false, await user('bep', 'Bà Hoàng Thị Tư (bếp)', 'kitchen'));

// ---------- lớp theo độ tuổi
const cls = async (code, name, ageGroup, room, teacherId, assistantId, capacity, tuition, mealPrice) =>
  (await post('/classes', { code, name, schoolYearId: year.id, branchId: branch.id, roomId: rooms[room], ageGroup, teacherId, assistantId, capacity, tuition, mealPrice, active: true, note: '' })).id;
const kNT = await cls('NT1', 'Nhà trẻ Ong Vàng', 'nursery', 'Phòng Hoa Mai', tLan, aBinh, 15, 4_500_000, 35_000);
const kMam = await cls('M1', 'Mầm Thỏ Ngọc', 'small', 'Phòng Hoa Sen', tHa, null, 20, 4_000_000, 35_000);
const kChoi = await cls('C1', 'Chồi Sơn Ca', 'medium', 'Phòng Hoa Cúc', tMai, null, 25, 3_800_000, 35_000);
const kLa = await cls('L1', 'Lá Họa Mi', 'large', 'Phòng Hoa Lan', tHoa, null, 25, 3_800_000, 35_000);

// ---------- trẻ, phụ huynh, người đón (tên giả)
const yearsAgo = (n, m = 0) => {
  const d = new Date(`${today}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() - n * 12 - m);
  return d.toISOString().slice(0, 10);
};
const kids = [
  ['Nguyễn Minh An', 'Bin', 'm', yearsAgo(2, 3), kNT, ['sữa bò'], 'Dị ứng đạm sữa bò, uống sữa công thức thủy phân'],
  ['Trần Bảo Ngọc', 'Na', 'f', yearsAgo(2, 6), kNT, [], ''],
  ['Lê Gia Huy', 'Tôm', 'm', yearsAgo(2, 1), kNT, [], ''],
  ['Phạm Khánh Linh', 'Mít', 'f', yearsAgo(3, 4), kMam, ['trứng'], ''],
  ['Hoàng Đức Minh', 'Sóc', 'm', yearsAgo(3, 7), kMam, [], ''],
  ['Vũ Thảo Vy', 'Bông', 'f', yearsAgo(3, 2), kMam, [], ''],
  ['Đặng Quốc Bảo', 'Bơ', 'm', yearsAgo(3, 9), kMam, ['đậu phộng'], 'Phản ứng nặng, có thuốc ở phòng y tế'],
  ['Bùi Ngọc Hân', 'Kem', 'f', yearsAgo(4, 5), kChoi, [], ''],
  ['Đỗ Tuấn Kiệt', 'Gấu', 'm', yearsAgo(4, 2), kChoi, ['tôm', 'cua'], ''],
  ['Ngô Phương Anh', 'Cún', 'f', yearsAgo(4, 8), kChoi, [], ''],
  ['Dương Hải Đăng', 'Bi', 'm', yearsAgo(4, 1), kChoi, [], ''],
  ['Lý Thu Trang', 'Nấm', 'f', yearsAgo(5, 3), kLa, [], ''],
  ['Trịnh Gia Bảo', 'Su', 'm', yearsAgo(5, 6), kLa, ['sữa bò'], ''],
  ['Mai Anh Thư', 'Thỏ', 'f', yearsAgo(5, 9), kLa, [], ''],
  ['Cao Minh Khôi', 'Đậu', 'm', yearsAgo(5, 1), kLa, [], ''],
  ['Tạ Bảo Châu', 'Mèo', 'f', yearsAgo(4, 0), null, [], ''],
];
const monthStart = today.slice(0, 8) + '01';
const prevMonth = (() => {
  const d = new Date(`${monthStart}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() - 1);
  return d.toISOString().slice(0, 7);
})();
const C = [];
const MOMS = ['Thu Hà', 'Ngọc Lan', 'Minh Thư', 'Thanh Hương', 'Bích Ngọc', 'Thu Trang', 'Mai Anh', 'Hồng Nhung', 'Phương Thảo', 'Kim Oanh', 'Diệu Linh', 'Thanh Tâm', 'Hải Yến', 'Quỳnh Như', 'Lan Anh', 'Thúy Vân'];
const DADS = ['Văn Hùng', 'Minh Tuấn', 'Quốc Huy', 'Đức Anh', 'Văn Nam', 'Hoàng Long', 'Thành Trung', 'Mạnh Cường', 'Văn Dũng', 'Quang Vinh', 'Hữu Phước', 'Trọng Nghĩa', 'Tiến Đạt', 'Công Sơn', 'Xuân Bách', 'Đình Khoa'];
let n = 0;
for (const [name, nickname, gender, birthDay, classId, allergies, allergyNote] of kids) {
  n++;
  const last = name.split(' ')[0];
  const c = await post('/children', { name, nickname, gender, birthDay, branchId: branch.id, address: `${n} ngõ ${10 + n} Nguyễn Trãi, Hà Nội`, allergies, allergyNote, healthNote: '', note: '', photo: null });
  const phone = (k) => `09${String(10 + n).padStart(2, '0')}00000${k}`;
  const g = await post(`/children/${c.id}/guardians`, { name: `Trần ${MOMS[n - 1]}`, relation: 'Mẹ', phone: phone(1), isPrimary: true, canPickup: true, idNote: '', validUntil: '', note: '', photo: null, active: true });
  await post(`/children/${c.id}/guardians`, { name: `${last} ${DADS[n - 1]}`, relation: 'Bố', phone: phone(2), isPrimary: false, canPickup: true, idNote: '', validUntil: '', note: '', photo: null, active: true });
  if (n === 4) await post(`/children/${c.id}/guardians`, { name: 'Nguyễn Văn Ông', relation: 'Ông nội', phone: phone(3), isPrimary: false, canPickup: true, idNote: 'CCCD đuôi 4821', validUntil: addDays(today, 30), note: '', photo: null, active: true });
  if (n === 5) await post(`/children/${c.id}/guardians`, { name: 'Trần Văn Chú', relation: 'Chú', phone: phone(4), isPrimary: false, canPickup: false, idNote: '', validUntil: '', note: 'Gia đình yêu cầu không giao trẻ', photo: null, active: true });
  if (classId) await post(`/children/${c.id}/place`, { classId, fromDay: `${prevMonth}-01` });
  C.push({ id: c.id, classId, guardianId: g.id });
}

// ---------- phụ phí đăng ký, miễn giảm
await post(`/fees/children/${C[7].id}/services`, { serviceId: sBus, fromPeriod: prevMonth, toPeriod: '' });
await post(`/fees/children/${C[11].id}/services`, { serviceId: sBus, fromPeriod: prevMonth, toPeriod: '' });
for (const i of [8, 11, 12, 13]) await post(`/fees/children/${C[i].id}/services`, { serviceId: sEng, fromPeriod: prevMonth, toPeriod: '' });
await post('/fees/discounts', { childId: C[5].id, kind: 'percent', value: 10, reason: 'Con thứ hai cùng học tại trường', fromPeriod: prevMonth, toPeriod: '' });

// ---------- thực đơn tuần này (có ghi chất gây dị ứng)
const monday = (() => {
  const d = new Date(`${today}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
})();
const dishes = [
  [['Cháo thịt bằm', []], ['Cơm, canh tôm bí đỏ, thịt kho trứng', ['tôm', 'trứng']], ['Sữa chua, chuối', ['sữa bò']]],
  [['Phở gà', []], ['Cơm, cá basa sốt cà, canh rau ngót', ['cá']], ['Bánh flan', ['trứng', 'sữa bò']]],
  [['Bún bò', []], ['Cơm, thịt gà rim, canh cua mồng tơi', ['cua']], ['Chè đậu xanh', []]],
  [['Mì trứng', ['trứng']], ['Cơm, đậu phụ sốt thịt, canh bí xanh', ['đậu nành']], ['Sữa tươi, bánh quy', ['sữa bò']]],
  [['Xôi gấc', []], ['Cơm, thịt bò xào, canh khoai tây', []], ['Bánh đậu phộng', ['đậu phộng']]],
];
const items = [];
dishes.forEach((day, i) => ['breakfast', 'lunch', 'snack'].forEach((slot, j) => items.push({ day: addDays(monday, i), slot, dish: day[j][0], allergens: day[j][1] })));
await put('/menu', { from: monday, items });

// ---------- học phí: tháng trước và tháng này, một số phiếu thu
await post('/fees/monthly', { period: prevMonth, classId: null });
await post('/fees/monthly', { period: today.slice(0, 7), classId: null });
for (const i of [0, 1, 3, 4, 7, 8, 9, 11, 12]) {
  const f = await get(`/fees/children/${C[i].id}`);
  const amount = i % 4 === 0 ? Math.round(f.totals.balance / 2000) * 1000 : f.totals.balance;
  if (amount > 0) await post('/fees/receipts', { clientKey: key(), childId: C[i].id, amount, method: i % 3 === 0 ? 'cash' : 'transfer', note: '' });
}

// ---------- các ngày đã qua trong tháng: điểm danh đến, thỉnh thoảng nghỉ không báo
for (let d = monthStart, k = 0; d < today; d = addDays(d, 1)) {
  const wd = new Date(`${d}T00:00:00Z`).getUTCDay();
  if (wd === 0 || wd === 6) continue;
  for (const c of C) {
    if (!c.classId) continue;
    k++;
    if (k % 11 === 0) await post('/attendance/absent', { childId: c.id, day: d, note: '' });
    else await post('/attendance/in', { childId: c.id, day: d, broughtBy: '', note: '' });
  }
}

// ---------- hôm nay: báo nghỉ, điểm danh, giao trẻ, sổ liên lạc
const weekday = new Date(`${today}T00:00:00Z`).getUTCDay();
if (weekday >= 1 && weekday <= 5) {
  await post(`/children/${C[2].id}/leaves`, { fromDay: today, toDay: addDays(today, 1), reason: 'Bé bị sốt', source: 'Mẹ gọi điện' });
  for (const [i, c] of C.entries()) {
    if (!c.classId || i === 2 || i === 10) continue;
    await post('/attendance/in', { childId: c.id, broughtBy: i % 2 ? 'Mẹ' : 'Bố', note: '' });
  }
  await post('/attendance/out', { childId: C[1].id, guardianId: C[1].guardianId, note: '' });
  await put('/notes', { childId: C[0].id, day: today, meal: 'most', nap: 'good', hygiene: 'Đi vệ sinh 2 lần', activity: 'Tô màu, hát bài Cả nhà thương nhau', comment: 'Bé ngoan, chơi hòa đồng với bạn.' });
  await post('/incidents', { childId: C[4].id, day: today, time: '10:15', kind: 'Ngã nhẹ', description: 'Bé vấp ngã khi chạy ở sân, trầy đầu gối', action: 'Rửa vết thương, dán băng', parentInformed: true });
}
for (const [i, c] of C.slice(0, 6).entries())
  await post(`/children/${c.id}/health`, { day: monthStart, weightKg: 12 + i * 1.3, heightCm: 86 + i * 3.5, note: 'Cân đo đầu tháng' });

saveAccounts();
console.log(`Đã tạo dữ liệu mẫu: 4 lớp, ${C.length} trẻ, người đón, thực đơn, điểm danh, học phí.`);
console.log(`Tài khoản và mật khẩu ghi ở: ${outFile}`);
