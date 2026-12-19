// SPDX-License-Identifier: GPL-3.0-or-later
// Dữ kiện cho checklist người mới, đọc từ API có sẵn của HOLO Preschool (chỉ GET, không sửa server).
// Mỗi dữ kiện đọc riêng: lỗi/thiếu quyền => undefined (coi như chưa biết, việc đó chưa đánh dấu).
import { apiGet } from './adapter.ts';
import type { Facts, Viewer } from './types.ts';

async function safe<T>(fn: () => Promise<T>): Promise<T | undefined> {
  try {
    return await fn();
  } catch {
    return undefined;
  }
}

/** Ngày hôm nay theo máy (YYYY-MM-DD) và thứ Hai của tuần này: đủ cho checklist, không cần múi giờ của trường. */
function weekRange(): { monday: string; sunday: string } {
  const d = new Date();
  const iso = (x: Date) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
  const mon = new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7));
  const sun = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + 6);
  return { monday: iso(mon), sunday: iso(sun) };
}

/** Mọi ngày có thể có dữ liệu (phiếu thu, báo cáo). */
const ALL = 'from=2000-01-01&to=2099-12-31';

export async function loadFacts(v: Viewer): Promise<Facts> {
  const has = (p: string) => v.permissions.includes(p);
  const wk = weekRange();
  const [shop, classes, children, report, menu, payments] = await Promise.all([
    safe(() => apiGet<{ phone?: string | null; address?: string | null }>('/shop')),
    has('class.view') ? safe(() => apiGet<unknown[]>('/classes')) : undefined,
    has('child.view') ? safe(() => apiGet<unknown[]>('/children')) : undefined,
    has('report.view') ? safe(() => apiGet<{ attendance?: { present: number } }>(`/reports?${ALL}`)) : undefined,
    has('meal.view') ? safe(() => apiGet<{ day: string }[]>(`/menu?from=${wk.monday}`)) : undefined,
    has('fee.view') ? safe(() => apiGet<{ kind?: string; status: string }[]>(`/fees/payments?${ALL}`)) : undefined,
  ]);
  return {
    schoolInfo: shop ? !!(shop.phone?.trim() || shop.address?.trim()) : undefined,
    hasClass: Array.isArray(classes) ? classes.length > 0 : undefined,
    hasChild: Array.isArray(children) ? children.length > 0 : undefined,
    hasAttendance: report?.attendance ? report.attendance.present > 0 : undefined,
    hasMenu: Array.isArray(menu) ? menu.some((m) => m.day >= wk.monday && m.day <= wk.sunday) : undefined,
    hasPayment: Array.isArray(payments) ? payments.some((p) => p.status === 'done' && p.kind !== 'refund') : undefined,
  };
}
