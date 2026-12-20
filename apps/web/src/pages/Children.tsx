// SPDX-License-Identifier: GPL-3.0-or-later
// Danh sách trẻ: tìm không dấu theo tên, mã, phụ huynh; lọc trạng thái, lớp; thêm hồ sơ; xuất Excel.
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { CHILD_STATUS_LABELS, CHILD_STATUSES, type ChildDto, type ClassDto } from '@preschool/shared';
import { api, download, errMsg } from '../lib/api.ts';
import { t } from '../lib/i18n.ts';
import { fmtVnd } from '../lib/format.ts';
import { toast, useApp } from '../lib/store.ts';
import { Badge, Button, Card, Empty, Input, Loading, PageHeader, Select } from '../components/ui.tsx';
import { CHILD_STATUS_COLORS, ChildForm, ageText } from '../components/kids.tsx';

export default function Children() {
  const can = useApp((s) => s.can);
  const nav = useNavigate();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('active');
  const [classId, setClassId] = useState('');
  const [form, setForm] = useState(false);
  const classes = useQuery({ queryKey: ['classes'], queryFn: () => api.get<ClassDto[]>('/classes') });
  const list = useQuery({
    queryKey: ['children', q, status, classId],
    queryFn: () => api.get<ChildDto[]>(`/children?q=${encodeURIComponent(q)}${status ? `&status=${status}` : ''}${classId ? `&classId=${classId}` : ''}`),
  });
  return (
    <div>
      <PageHeader
        title={t('Trẻ')}
        actions={
          <>
            <Button variant="outline" onClick={() => download('/children/export', 'danh-sach-tre.xlsx').catch((e) => toast(errMsg(e), 'error'))}>
              {t('Xuất Excel')}
            </Button>
            {can('child.manage') && <Button data-tour="children-add" onClick={() => setForm(true)}>{t('+ Thêm trẻ')}</Button>}
          </>
        }
      />
      <div data-tour={list.data ? 'children-filter' : undefined} className="mb-3 flex flex-wrap gap-2">
        <Input className="w-72" placeholder={t('Tìm tên, mã, tên hoặc SĐT phụ huynh…')} value={q} onChange={(e) => setQ(e.target.value)} />
        <Select className="w-44" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">{t('Mọi trạng thái')}</option>
          {CHILD_STATUSES.map((s) => (
            <option key={s} value={s}>
              {t(CHILD_STATUS_LABELS[s])}
            </option>
          ))}
        </Select>
        <Select className="w-48" value={classId} onChange={(e) => setClassId(e.target.value)}>
          <option value="">{t('Mọi lớp')}</option>
          {(classes.data ?? []).map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>
      </div>
      {!list.data ? (
        <Loading />
      ) : list.data.length === 0 ? (
        <Empty title={t('Không có trẻ nào')} />
      ) : (
        <Card tour="children-list">
          <div className="divide-y divide-slate-100">
            {list.data.map((c) => (
              <Link key={c.id} to={`/children/${c.id}`} className="flex flex-wrap items-center gap-3 py-2 hover:bg-slate-50">
                <div className="min-w-56 flex-1">
                  <div className="font-medium">
                    {c.name} {c.nickname && <span className="text-slate-500">({c.nickname})</span>} <Badge color={CHILD_STATUS_COLORS[c.status]}>{t(CHILD_STATUS_LABELS[c.status])}</Badge>
                  </div>
                  <div className="text-xs text-slate-500">
                    {c.code} · {ageText(c.ageMonths)} · {c.className ?? t('Chưa xếp lớp')} · {c.parentName} {c.parentPhone}
                  </div>
                </div>
                {c.allergies.length > 0 && <Badge color="red">{t('Dị ứng: {a}', { a: c.allergies.join(', ') })}</Badge>}
                {c.balance !== null && <div className={`w-32 text-right text-sm tabular ${c.balance > 0 ? 'text-red-600' : 'text-slate-500'}`}>{c.balance ? fmtVnd(c.balance) : ''}</div>}
              </Link>
            ))}
          </div>
        </Card>
      )}
      {form && <ChildForm c={null} onClose={() => setForm(false)} onSaved={(c) => nav(`/children/${c.id}`)} />}
    </div>
  );
}
