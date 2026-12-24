// SPDX-License-Identifier: GPL-3.0-or-later
// Nhật ký thao tác (BR-32): ai, lúc nào, làm gì, lý do. Chỉ đọc.
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { addDays } from '@preschool/shared';
import { api } from '../lib/api.ts';
import { t, viDates } from '../lib/i18n.ts';
import { fmtDateTime, todayIso } from '../lib/format.ts';
import { Card, Field, Input, Loading, PageHeader, Select } from '../components/ui.tsx';

interface AuditRow {
  id: string;
  at: number;
  user: string | null;
  action: string;
  entityType: string | null;
  entityId: string | null;
  meta: unknown;
}

const GROUPS: [string, string][] = [
  ['', 'Mọi thao tác'],
  ['child.view', 'Xem hồ sơ trẻ'],
  ['child.', 'Hồ sơ trẻ, xếp lớp, thôi học'],
  ['guardian.', 'Người đón'],
  ['pickup.', 'Giao trẻ bị từ chối'],
  ['attendance.', 'Điểm danh, giao trẻ'],
  ['leave.', 'Báo nghỉ'],
  ['note.', 'Sổ liên lạc'],
  ['health.', 'Sức khỏe'],
  ['incident.', 'Sự cố'],
  ['menu.', 'Thực đơn'],
  ['class.', 'Lớp học'],
  ['charge.', 'Khoản phải thu'],
  ['discount.', 'Miễn giảm'],
  ['service.', 'Phụ phí'],
  ['payment.', 'Phiếu thu, phiếu hoàn'],
  ['fee.', 'Lập phí tháng'],
  ['cash.', 'Thu chi'],
  ['payroll.', 'Tiền lương'],
  ['staff.', 'Nhân sự'],
  ['user.', 'Tài khoản'],
  ['policy.', 'Chính sách'],
  ['shop.', 'Thông tin trường'],
  ['backup.', 'Sao lưu'],
];

const metaText = (m: unknown): string => {
  if (!m || typeof m !== 'object') return m ? String(m) : '';
  return Object.entries(m as Record<string, unknown>)
    .map(([k, v]) => `${k}: ${viDates(typeof v === 'object' ? JSON.stringify(v) : String(v))}`)
    .join(' · ');
};

export default function Audit() {
  const [from, setFrom] = useState(addDays(todayIso(), -7));
  const [to, setTo] = useState(todayIso());
  const [action, setAction] = useState('');
  const [q, setQ] = useState('');
  const qs = new URLSearchParams({ from, to, ...(action ? { action } : {}), ...(q.trim() ? { q: q.trim() } : {}) });
  const list = useQuery({ queryKey: ['audit', qs.toString()], queryFn: () => api.get<AuditRow[]>(`/audit?${qs}`) });
  return (
    <div>
      <PageHeader title={t('Nhật ký thao tác')} subtitle={t('Ghi lại ai xem hồ sơ trẻ, giao trẻ, sửa, hủy, miễn giảm, hoàn tiền, lúc nào và lý do.')} />
      <div className="mb-3 flex flex-wrap items-end gap-2">
        <Field label={t('Từ ngày')}>
          <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </Field>
        <Field label={t('Đến ngày')}>
          <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </Field>
        <Field label={t('Nhóm')}>
          <Select className="w-44" value={action} onChange={(e) => setAction(e.target.value)}>
            {GROUPS.map(([k, v]) => (
              <option key={k} value={k}>
                {t(v)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('Tìm')}>
          <Input className="w-56" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('Tên người, lý do…')} />
        </Field>
      </div>
      <Card>
        {!list.data ? (
          <Loading />
        ) : (
          <div className="divide-y divide-slate-100">
            {list.data.map((r) => (
              <div key={r.id} className="flex flex-wrap gap-3 py-1.5 text-sm">
                <span className="w-36 tabular text-slate-500">{fmtDateTime(r.at)}</span>
                <span className="w-32 font-medium">{r.user ?? t('Hệ thống')}</span>
                <span className="w-44 font-mono text-xs leading-5">{r.action}</span>
                <span className="min-w-0 flex-1 break-words text-xs leading-5 text-slate-600">{metaText(r.meta)}</span>
              </div>
            ))}
            {list.data.length === 0 && <p className="py-2 text-sm text-slate-500">{t('Không có thao tác nào.')}</p>}
          </div>
        )}
      </Card>
    </div>
  );
}
