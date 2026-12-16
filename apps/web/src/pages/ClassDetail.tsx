// SPDX-License-Identifier: GPL-3.0-or-later
// Chi tiết lớp: thông tin, danh sách trẻ, xếp trẻ vào lớp.
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { AGE_GROUP_LABELS, CHILD_STATUS_LABELS, type ChildDto, type ClassDto } from '@preschool/shared';
import { api } from '../lib/api.ts';
import { t } from '../lib/i18n.ts';
import { fmtVnd, todayIso } from '../lib/format.ts';
import { toast, useApp } from '../lib/store.ts';
import { Badge, Button, Card, Empty, Field, Input, Loading, Modal, PageHeader, Select } from '../components/ui.tsx';
import { CHILD_STATUS_COLORS, ClassForm, ageText, useAct } from '../components/kids.tsx';

export default function ClassDetail() {
  const { id } = useParams();
  const can = useApp((s) => s.can);
  const [edit, setEdit] = useState(false);
  const [place, setPlace] = useState(false);
  const c = useQuery({ queryKey: ['class', id], queryFn: () => api.get<ClassDto>(`/classes/${id}`) });
  const kids = useQuery({ queryKey: ['children', 'class', id], queryFn: () => api.get<ChildDto[]>(`/children?classId=${id}`), enabled: can('child.view') });
  if (!c.data) return <Loading />;
  const k = c.data;
  return (
    <div>
      <PageHeader
        back={<Link to="/classes" className="text-brand-700 hover:underline">← {t('Lớp học')}</Link>}
        title={`${k.code} · ${k.name}`}
        subtitle={`${t(AGE_GROUP_LABELS[k.ageGroup])} · ${k.schoolYearName} · ${k.branchName}`}
        actions={
          <>
            <Link to={`/attendance?classId=${k.id}`}>
              <Button variant="outline">{t('Điểm danh')}</Button>
            </Link>
            {can('child.lifecycle') && <Button onClick={() => setPlace(true)}>{t('+ Xếp trẻ vào lớp')}</Button>}
            {can('class.manage') && (
              <Button variant="secondary" onClick={() => setEdit(true)}>
                {t('Sửa lớp')}
              </Button>
            )}
          </>
        }
      />
      <div className="mb-4 grid gap-3 sm:grid-cols-4">
        <Card>
          <div className="text-xs text-slate-500">{t('Sĩ số')}</div>
          <div className="text-xl font-bold">
            {k.enrolled}/{k.capacity}
          </div>
        </Card>
        <Card>
          <div className="text-xs text-slate-500">{t('Giáo viên')}</div>
          <div className="font-semibold">{k.teacherName ?? '—'}</div>
          <div className="text-sm text-slate-500">{k.assistantName ?? ''}</div>
        </Card>
        <Card>
          <div className="text-xs text-slate-500">{t('Học phí tháng')}</div>
          <div className="text-xl font-bold">{fmtVnd(k.tuition)}</div>
        </Card>
        <Card>
          <div className="text-xs text-slate-500">{t('Tiền ăn một ngày')}</div>
          <div className="text-xl font-bold">{fmtVnd(k.mealPrice)}</div>
        </Card>
      </div>
      <Card title={t('Trẻ trong lớp')}>
        {!kids.data ? (
          <Loading />
        ) : kids.data.length === 0 ? (
          <Empty title={t('Lớp chưa có trẻ')} />
        ) : (
          <div className="divide-y divide-slate-100">
            {kids.data.map((ch) => (
              <Link key={ch.id} to={`/children/${ch.id}`} className="flex flex-wrap items-center gap-3 py-2 hover:bg-slate-50">
                <div className="min-w-48 flex-1">
                  <div className="font-medium">
                    {ch.name} {ch.nickname && <span className="text-slate-500">({ch.nickname})</span>} <Badge color={CHILD_STATUS_COLORS[ch.status]}>{t(CHILD_STATUS_LABELS[ch.status])}</Badge>
                  </div>
                  <div className="text-xs text-slate-500">
                    {ch.code} · {ageText(ch.ageMonths)} · {ch.parentName} {ch.parentPhone}
                  </div>
                </div>
                {ch.allergies.length > 0 && <Badge color="red">{t('Dị ứng: {a}', { a: ch.allergies.join(', ') })}</Badge>}
              </Link>
            ))}
          </div>
        )}
      </Card>
      {edit && <ClassForm c={k} onClose={() => setEdit(false)} />}
      {place && <PlaceDialog classId={k.id} onClose={() => setPlace(false)} />}
    </div>
  );
}

/** Xếp trẻ chưa có lớp (chờ nhập học, đã thôi học) vào lớp. */
export function PlaceDialog({ classId, childId, onClose }: { classId?: string; childId?: string; onClose: () => void }) {
  const { busy, run } = useAct();
  const [q, setQ] = useState('');
  const [f, setF] = useState({ childId: childId ?? '', classId: classId ?? '', fromDay: todayIso() });
  const kids = useQuery({ queryKey: ['children', 'unplaced'], queryFn: () => api.get<ChildDto[]>('/children'), enabled: !childId });
  const classes = useQuery({ queryKey: ['classes'], queryFn: () => api.get<ClassDto[]>('/classes'), enabled: !classId });
  const cand = (kids.data ?? []).filter((k) => ['pending', 'withdrawn'].includes(k.status) && (!q || k.name.toLowerCase().includes(q.toLowerCase())));
  const save = async () => {
    const r = await run(() => api.post<{ warning: string | null }>(`/children/${f.childId}/place`, { classId: f.classId, fromDay: f.fromDay }), t('Đã xếp lớp'));
    if (r) {
      if (r.warning) toast(r.warning, 'error');
      onClose();
    }
  };
  return (
    <Modal
      open
      onClose={onClose}
      title={t('Xếp lớp')}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t('Đóng')}
          </Button>
          <Button loading={busy} disabled={!f.childId || !f.classId} onClick={() => void save()}>
            {t('Xếp lớp')}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        {!childId && (
          <>
            <Input placeholder={t('Tìm trẻ chờ nhập học…')} value={q} onChange={(e) => setQ(e.target.value)} />
            <Select value={f.childId} onChange={(e) => setF({ ...f, childId: e.target.value })} size={6} className="h-36">
              {cand.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.code} · {k.name} · {ageText(k.ageMonths)}
                </option>
              ))}
            </Select>
            {cand.length === 0 && <p className="text-sm text-slate-500">{t('Không có trẻ chờ nhập học. Thêm hồ sơ ở mục Trẻ.')}</p>}
          </>
        )}
        {!classId && (
          <Field label={t('Lớp')}>
            <Select value={f.classId} onChange={(e) => setF({ ...f, classId: e.target.value })}>
              <option value="">—</option>
              {(classes.data ?? []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} · {t(AGE_GROUP_LABELS[c.ageGroup])} ({c.enrolled}/{c.capacity})
                </option>
              ))}
            </Select>
          </Field>
        )}
        <Field label={t('Vào lớp từ ngày')}>
          <Input type="date" value={f.fromDay} onChange={(e) => setF({ ...f, fromDay: e.target.value })} />
        </Field>
      </div>
    </Modal>
  );
}
