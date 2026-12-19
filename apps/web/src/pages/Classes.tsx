// SPDX-License-Identifier: GPL-3.0-or-later
// Danh sách lớp theo năm học và khối tuổi.
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { AGE_GROUP_LABELS, type ClassDto } from '@preschool/shared';
import { api } from '../lib/api.ts';
import { t } from '../lib/i18n.ts';
import { fmtVnd } from '../lib/format.ts';
import { useApp } from '../lib/store.ts';
import { Badge, Button, Card, Empty, Loading, PageHeader, Select } from '../components/ui.tsx';
import { ClassForm, useCatalog } from '../components/kids.tsx';

const AGE_COLORS: Record<string, string> = { nursery: 'teal', small: 'blue', medium: 'violet', large: 'amber' };

export default function Classes() {
  const can = useApp((s) => s.can);
  const nav = useNavigate();
  const cat = useCatalog();
  const [yearId, setYearId] = useState('');
  const [all, setAll] = useState(false);
  const [form, setForm] = useState(false);
  const list = useQuery({ queryKey: ['classes', yearId, all], queryFn: () => api.get<ClassDto[]>(`/classes?all=${all ? 1 : 0}${yearId ? `&yearId=${yearId}` : ''}`) });
  if (!list.data) return <Loading />;
  return (
    <div>
      <PageHeader title={t('Lớp học')} actions={can('class.manage') && <Button data-tour="classes-new" onClick={() => setForm(true)}>{t('+ Thêm lớp')}</Button>} />
      <div data-tour="classes-filter" className="mb-3 flex flex-wrap gap-2">
        <Select className="w-48" value={yearId} onChange={(e) => setYearId(e.target.value)}>
          <option value="">{t('Mọi năm học')}</option>
          {cat.years.map((y) => (
            <option key={y.id} value={y.id}>
              {y.name}
            </option>
          ))}
        </Select>
        <Select className="w-48" value={all ? '1' : '0'} onChange={(e) => setAll(e.target.value === '1')}>
          <option value="0">{t('Lớp đang hoạt động')}</option>
          <option value="1">{t('Cả lớp đã đóng')}</option>
        </Select>
      </div>
      {list.data.length === 0 ? (
        <Empty title={t('Chưa có lớp nào')}>{t('Thêm năm học trong Danh mục, rồi thêm lớp theo khối tuổi.')}</Empty>
      ) : (
        <Card tour="classes-list">
          <div className="divide-y divide-slate-100">
            {list.data.map((c) => (
              <button key={c.id} type="button" onClick={() => nav(`/classes/${c.id}`)} className="flex w-full flex-wrap items-center gap-3 py-2 text-left hover:bg-slate-50">
                <div className="min-w-56 flex-1">
                  <div className="font-medium">
                    {c.code} · {c.name} <Badge color={AGE_COLORS[c.ageGroup]}>{t(AGE_GROUP_LABELS[c.ageGroup])}</Badge> {!c.active && <Badge>{t('Đã đóng')}</Badge>}
                  </div>
                  <div className="text-xs text-slate-500">
                    {c.schoolYearName} · {c.branchName} · {c.roomName ?? t('Chưa xếp phòng')} · {c.teacherName ?? t('Chưa có giáo viên')}
                    {c.assistantName ? ` + ${c.assistantName}` : ''}
                  </div>
                </div>
                <div className="w-28 text-sm tabular">{t('Sĩ số {a}/{b}', { a: c.enrolled, b: c.capacity })}</div>
                <div className="w-40 text-right text-sm tabular">
                  {fmtVnd(c.tuition)}
                  <div className="text-xs text-slate-500">{t('Ăn {a}/ngày', { a: fmtVnd(c.mealPrice) })}</div>
                </div>
              </button>
            ))}
          </div>
        </Card>
      )}
      {form && <ClassForm c={null} onClose={() => setForm(false)} />}
    </div>
  );
}
