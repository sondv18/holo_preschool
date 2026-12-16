// SPDX-License-Identifier: GPL-3.0-or-later
// Hồ sơ một trẻ: thông tin, người đón, lớp, điểm danh & báo nghỉ, sổ liên lạc, sức khỏe, sự cố, học phí.
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import {
  CHILD_STATUS_LABELS,
  DAY_STATE_LABELS,
  MEAL_LEVEL_LABELS,
  NAP_LEVEL_LABELS,
  type ChildDetailDto,
  type ClassDto,
  type GuardianDto,
  type LeaveDto,
} from '@preschool/shared';
import { api } from '../lib/api.ts';
import { t } from '../lib/i18n.ts';
import { fmtDate, fmtDateTime, fmtTime, todayIso } from '../lib/format.ts';
import { useApp } from '../lib/store.ts';
import { Badge, Button, Card, Empty, Field, Input, Loading, Modal, PageHeader, Select, Tabs, Textarea } from '../components/ui.tsx';
import { Avatar, CHILD_STATUS_COLORS, ChildForm, GuardianForm, ReasonDialog, STATE_COLORS, ageText, useAct } from '../components/kids.tsx';
import { ChildFees } from '../components/fees.tsx';
import { PlaceDialog } from './ClassDetail.tsx';

type Tab = 'profile' | 'attendance' | 'care' | 'fees';

export default function ChildDetail() {
  const { id = '' } = useParams();
  const can = useApp((s) => s.can);
  const [tab, setTab] = useState<Tab>('profile');
  const q = useQuery({ queryKey: ['child', id], queryFn: () => api.get<ChildDetailDto>(`/children/${id}`) });
  const photo = useQuery({ queryKey: ['child', id, 'photo'], queryFn: () => api.get<{ photo: string | null }>(`/children/${id}/photo`) });
  const [dlg, setDlg] = useState<null | 'edit' | 'place' | 'transfer' | 'reserve' | 'resume' | 'withdraw' | 'leave'>(null);
  if (!q.data) return <Loading />;
  const d = q.data;
  const c = d.child;
  const inClass = !!c.classId && c.status === 'active';
  return (
    <div>
      <PageHeader
        back={<Link to="/children" className="text-brand-700 hover:underline">← {t('Trẻ')}</Link>}
        title={
          <span className="flex items-center gap-3">
            <Avatar src={photo.data?.photo} name={c.name} size={44} />
            <span>
              {c.name}
              {c.nickname && <span className="ml-2 text-base font-normal text-slate-500">({c.nickname})</span>}
            </span>
          </span>
        }
        subtitle={`${c.code} · ${ageText(c.ageMonths)} · ${c.className ?? t('Chưa xếp lớp')}`}
        actions={
          <>
            <Badge color={CHILD_STATUS_COLORS[c.status]}>{t(CHILD_STATUS_LABELS[c.status])}</Badge>
            {can('attendance.mark') && ['active', 'reserved'].includes(c.status) && (
              <Button variant="outline" onClick={() => setDlg('leave')}>
                {t('Báo nghỉ')}
              </Button>
            )}
            {can('child.lifecycle') && !c.classId && ['pending', 'active'].includes(c.status) && <Button onClick={() => setDlg('place')}>{t('Xếp lớp')}</Button>}
            {can('child.lifecycle') && inClass && (
              <>
                <Button variant="outline" onClick={() => setDlg('transfer')}>
                  {t('Chuyển lớp')}
                </Button>
                <Button variant="outline" onClick={() => setDlg('reserve')}>
                  {t('Bảo lưu')}
                </Button>
              </>
            )}
            {can('child.lifecycle') && c.status === 'reserved' && <Button onClick={() => setDlg('resume')}>{t('Đi học lại')}</Button>}
            {can('child.withdraw') && ['active', 'reserved', 'pending'].includes(c.status) && (
              <Button variant="danger" onClick={() => setDlg('withdraw')}>
                {t('Thôi học')}
              </Button>
            )}
            {can('child.manage') && (
              <Button variant="secondary" onClick={() => setDlg('edit')}>
                {t('Sửa hồ sơ')}
              </Button>
            )}
          </>
        }
      />
      {(c.allergies.length > 0 || c.allergyNote) && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-800">
          <b>{t('Dị ứng')}:</b> {c.allergies.join(', ')} {c.allergyNote && `· ${c.allergyNote}`}
        </div>
      )}
      <Tabs<Tab>
        value={tab}
        onChange={setTab}
        items={[
          { id: 'profile', label: t('Hồ sơ & người đón') },
          { id: 'attendance', label: t('Điểm danh & báo nghỉ') },
          ...(can('child.care') ? [{ id: 'care' as Tab, label: t('Sổ liên lạc & sức khỏe') }] : []),
          ...(can('fee.view') ? [{ id: 'fees' as Tab, label: t('Học phí') }] : []),
        ]}
      />
      {tab === 'profile' && <Profile d={d} />}
      {tab === 'attendance' && <AttendanceTab d={d} />}
      {tab === 'care' && <CareTab d={d} />}
      {tab === 'fees' && <ChildFees childId={id} />}

      {dlg === 'edit' && <ChildForm c={{ ...c, photo: photo.data?.photo ?? null }} onClose={() => setDlg(null)} />}
      {dlg === 'place' && <PlaceDialog childId={id} onClose={() => setDlg(null)} />}
      {dlg && ['transfer', 'reserve', 'resume', 'withdraw', 'leave'].includes(dlg) && <Lifecycle kind={dlg as LifeKind} childId={id} classId={c.classId} onClose={() => setDlg(null)} />}
    </div>
  );
}

type LifeKind = 'transfer' | 'reserve' | 'resume' | 'withdraw' | 'leave';

function Lifecycle({ kind, childId, classId, onClose }: { kind: LifeKind; childId: string; classId: string | null; onClose: () => void }) {
  const { busy, run } = useAct();
  const [day, setDay] = useState(todayIso());
  const [until, setUntil] = useState(todayIso());
  const [toClassId, setToClassId] = useState('');
  const [graduate, setGraduate] = useState(false);
  const classes = useQuery({ queryKey: ['classes'], queryFn: () => api.get<ClassDto[]>('/classes'), enabled: kind === 'transfer' });
  const done = (r: unknown) => r !== undefined && onClose();
  if (kind === 'resume')
    return (
      <Modal
        open
        onClose={onClose}
        title={t('Đi học lại')}
        footer={
          <Button loading={busy} onClick={() => void run(() => api.post(`/children/${childId}/resume`, { day }), t('Đã ghi đi học lại')).then(done)}>
            {t('Xác nhận')}
          </Button>
        }
      >
        <Field label={t('Ngày đi học lại')}>
          <Input type="date" value={day} onChange={(e) => setDay(e.target.value)} />
        </Field>
      </Modal>
    );
  const title = { transfer: t('Chuyển lớp'), reserve: t('Bảo lưu'), withdraw: t('Thôi học'), leave: t('Báo nghỉ') }[kind];
  const submit = (reason: string) => {
    const call = {
      transfer: () => api.post(`/children/${childId}/transfer`, { toClassId, day, reason }),
      reserve: () => api.post(`/children/${childId}/reserve`, { from: day, until, reason }),
      withdraw: () => api.post(`/children/${childId}/withdraw`, { day, reason, graduate }),
      leave: () => api.post(`/children/${childId}/leaves`, { fromDay: day, toDay: until < day ? day : until, reason }),
    }[kind];
    void run(call, t('Đã lưu')).then(done);
  };
  return (
    <ReasonDialog title={title} danger={kind === 'withdraw'} busy={busy} onClose={onClose} onSubmit={submit}>
      {kind === 'transfer' && (
        <Field label={t('Lớp mới')}>
          <Select value={toClassId} onChange={(e) => setToClassId(e.target.value)}>
            <option value="">{t('Chọn lớp')}</option>
            {(classes.data ?? [])
              .filter((x) => x.active && x.id !== classId)
              .map((x) => (
                <option key={x.id} value={x.id}>
                  {x.code} · {x.name} ({x.enrolled}/{x.capacity})
                </option>
              ))}
          </Select>
        </Field>
      )}
      <div className="grid grid-cols-2 gap-3">
        <Field label={kind === 'leave' || kind === 'reserve' ? t('Từ ngày') : t('Ngày hiệu lực')}>
          <Input type="date" value={day} onChange={(e) => setDay(e.target.value)} />
        </Field>
        {(kind === 'leave' || kind === 'reserve') && (
          <Field label={t('Đến ngày')}>
            <Input type="date" value={until} onChange={(e) => setUntil(e.target.value)} />
          </Field>
        )}
      </div>
      {kind === 'withdraw' && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={graduate} onChange={(e) => setGraduate(e.target.checked)} />
          {t('Ra trường (hoàn thành chương trình)')}
        </label>
      )}
      {kind === 'leave' && <p className="text-xs text-slate-500">{t('Báo trước giờ chốt suất ăn thì ngày nghỉ được hoàn tiền ăn theo chính sách của trường.')}</p>}
      {kind === 'withdraw' && <p className="text-xs text-slate-500">{t('Tiền ăn và học phí các ngày còn lại của tháng được tính lại; khoản dư ghi có vào công nợ để hoàn.')}</p>}
    </ReasonDialog>
  );
}

function Profile({ d }: { d: ChildDetailDto }) {
  const can = useApp((s) => s.can);
  const c = d.child;
  const [g, setG] = useState<GuardianDto | null | 'new'>(null);
  const [gPhoto, setGPhoto] = useState<GuardianDto | null>(null);
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card title={t('Thông tin trẻ')}>
        <dl className="grid grid-cols-3 gap-y-1.5 text-sm">
          <dt className="text-slate-500">{t('Ngày sinh')}</dt>
          <dd className="col-span-2">
            {fmtDate(c.birthDay)} · {c.gender === 'm' ? t('Nam') : t('Nữ')}
          </dd>
          <dt className="text-slate-500">{t('Địa chỉ')}</dt>
          <dd className="col-span-2">{c.address || '—'}</dd>
          <dt className="text-slate-500">{t('Sức khỏe')}</dt>
          <dd className="col-span-2 whitespace-pre-wrap">{c.healthNote || '—'}</dd>
          <dt className="text-slate-500">{t('Ghi chú')}</dt>
          <dd className="col-span-2 whitespace-pre-wrap">{c.note || '—'}</dd>
        </dl>
        <h3 className="mt-4 mb-1 text-sm font-semibold">{t('Quá trình học')}</h3>
        <div className="space-y-1 text-sm">
          {d.members.map((m) => (
            <div key={m.id}>
              <Link className="text-brand-700 hover:underline" to={`/classes/${m.classId}`}>
                {m.className}
              </Link>{' '}
              · {fmtDate(m.fromDay)} → {m.toDay ? fmtDate(m.toDay) : t('nay')} {m.endReason && <span className="text-slate-500">({m.endReason})</span>}
            </div>
          ))}
          {d.pauses.map((p) => (
            <div key={p.id} className="text-violet-700">
              {t('Bảo lưu')} {fmtDate(p.fromDay)} → {fmtDate(p.untilDay)} · {p.reason}
            </div>
          ))}
          {d.members.length === 0 && <p className="text-slate-500">{t('Chưa xếp lớp.')}</p>}
        </div>
      </Card>
      <Card
        title={t('Phụ huynh và người được đón')}
        actions={
          can('child.manage') && (
            <Button size="sm" onClick={() => setG('new')}>
              {t('+ Thêm')}
            </Button>
          )
        }
      >
        <div className="divide-y divide-slate-100">
          {d.guardians.map((x) => (
            <div key={x.id} className={`flex items-center gap-3 py-2 ${x.active ? '' : 'opacity-50'}`}>
              <button type="button" onClick={() => setGPhoto(x)}>
                <Avatar src={x.photo} name={x.name} size={48} />
              </button>
              <div className="min-w-0 flex-1 text-sm">
                <div className="font-semibold">
                  {x.name} <span className="font-normal text-slate-500">· {x.relation}</span>
                </div>
                <div className="text-slate-600">
                  {x.phone} {x.idNote && `· ${x.idNote}`}
                </div>
                <div className="mt-0.5 flex flex-wrap gap-1">
                  {x.isPrimary && <Badge color="blue">{t('Liên lạc chính')}</Badge>}
                  {x.canPickup ? <Badge color="emerald">{t('Được đón')}</Badge> : <Badge color="red">{t('Không được đón')}</Badge>}
                  {x.validUntil && <Badge color="amber">{t('Ủy quyền đến {d}', { d: fmtDate(x.validUntil) })}</Badge>}
                  {!x.active && <Badge>{t('Ngừng')}</Badge>}
                </div>
              </div>
              {can('child.manage') && (
                <Button size="xs" variant="ghost" onClick={() => setG(x)}>
                  {t('Sửa')}
                </Button>
              )}
            </div>
          ))}
          {d.guardians.length === 0 && <p className="py-2 text-sm text-slate-500">{t('Chưa có người đón. Trẻ chỉ được giao cho người có trong danh sách này.')}</p>}
        </div>
      </Card>
      {g && <GuardianForm childId={c.id} g={g === 'new' ? null : g} onClose={() => setG(null)} />}
      {gPhoto && (
        <Modal open onClose={() => setGPhoto(null)} title={`${gPhoto.name} · ${gPhoto.relation}`}>
          {gPhoto.photo ? <img src={gPhoto.photo} alt={gPhoto.name} className="mx-auto max-h-96 rounded-lg" /> : <p className="text-sm text-slate-500">{t('Chưa có ảnh.')}</p>}
        </Modal>
      )}
    </div>
  );
}

function AttendanceTab({ d }: { d: ChildDetailDto }) {
  const can = useApp((s) => s.can);
  const { busy, run } = useAct();
  const [voidLeave, setVoidLeave] = useState<LeaveDto | null>(null);
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card title={t('Báo nghỉ')}>
        <div className="divide-y divide-slate-100 text-sm">
          {d.leaves.map((l) => (
            <div key={l.id} className={`flex items-center gap-2 py-1.5 ${l.status === 'void' ? 'text-slate-400 line-through' : ''}`}>
              <div className="flex-1">
                {fmtDate(l.fromDay)}
                {l.toDay !== l.fromDay && ` → ${fmtDate(l.toDay)}`} · {l.reason}
                <div className="text-xs text-slate-500">
                  {t('Báo lúc {t}', { t: fmtDateTime(l.reportedAt) })} {l.source && `· ${l.source}`}
                </div>
              </div>
              {l.onTime ? <Badge color="emerald">{t('Trước giờ chốt')}</Badge> : <Badge color="amber">{t('Sau giờ chốt')}</Badge>}
              {can('attendance.mark') && l.status === 'open' && (
                <Button size="xs" variant="ghost" onClick={() => setVoidLeave(l)}>
                  {t('Hủy')}
                </Button>
              )}
            </div>
          ))}
          {d.leaves.length === 0 && <p className="py-2 text-slate-500">{t('Chưa có báo nghỉ.')}</p>}
        </div>
      </Card>
      <Card title={t('Điểm danh gần đây')}>
        <div className="divide-y divide-slate-100 text-sm">
          {d.attendance.map((a) => (
            <div key={a.day} className="flex items-center gap-2 py-1.5">
              <span className="w-24">{fmtDate(a.day)}</span>
              <Badge color={STATE_COLORS[a.state]}>{t(DAY_STATE_LABELS[a.state])}</Badge>
              <span className="flex-1 text-xs text-slate-500">
                {a.checkInAt && `${t('Đến')} ${fmtTime(a.checkInAt)}`} {a.checkOutAt && `· ${t('Về')} ${fmtTime(a.checkOutAt)}`} {a.pickupName && `· ${a.pickupName}`}
              </span>
              {a.lateMinutes > 0 && <Badge color="red">{t('Muộn {m} phút', { m: a.lateMinutes })}</Badge>}
            </div>
          ))}
          {d.attendance.length === 0 && <p className="py-2 text-slate-500">{t('Chưa có điểm danh.')}</p>}
        </div>
      </Card>
      {voidLeave && (
        <ReasonDialog
          danger
          busy={busy}
          title={t('Hủy báo nghỉ')}
          onClose={() => setVoidLeave(null)}
          onSubmit={(reason) => void run(() => api.post(`/leaves/${voidLeave.id}/void`, { reason }), t('Đã hủy')).then(() => setVoidLeave(null))}
        />
      )}
    </div>
  );
}

function CareTab({ d }: { d: ChildDetailDto }) {
  const { busy, run } = useAct();
  const c = d.child;
  const [h, setH] = useState({ day: todayIso(), weight: '', height: '', note: '' });
  const [inc, setInc] = useState({ day: todayIso(), time: '09:00', kind: '', description: '', action: '', parentInformed: false });
  const num = (s: string) => (s.trim() ? Number(s.replace(',', '.')) : null);
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card title={t('Sổ liên lạc')}>
        <div className="divide-y divide-slate-100 text-sm">
          {d.notes.map((n) => (
            <div key={n.id} className="py-2">
              <div className="font-semibold">{fmtDate(n.day)}</div>
              <div className="text-slate-600">
                {[n.meal && t(MEAL_LEVEL_LABELS[n.meal]), n.nap && t(NAP_LEVEL_LABELS[n.nap]), n.hygiene].filter(Boolean).join(' · ')}
              </div>
              {n.activity && <div>{n.activity}</div>}
              {n.comment && <div className="whitespace-pre-wrap text-slate-700">{n.comment}</div>}
            </div>
          ))}
          {d.notes.length === 0 && <Empty title={t('Chưa có nhận xét')}>{t('Giáo viên ghi nhận xét hằng ngày ở màn Điểm danh.')}</Empty>}
        </div>
      </Card>
      <div className="space-y-4">
        <Card title={t('Cân nặng, chiều cao')}>
          <table className="w-full text-sm">
            <tbody className="divide-y divide-slate-100">
              {d.health.map((x) => (
                <tr key={x.id}>
                  <td className="py-1">{fmtDate(x.day)}</td>
                  <td>{x.weightKg != null ? `${x.weightKg} kg` : ''}</td>
                  <td>{x.heightCm != null ? `${x.heightCm} cm` : ''}</td>
                  <td className="text-xs text-slate-500">{x.note}</td>
                  <td className="text-right">
                    <Button size="xs" variant="ghost" onClick={() => void run(() => api.del(`/health/${x.id}`), t('Đã xóa'))}>
                      {t('Xóa')}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="mt-3 grid grid-cols-4 gap-2">
            <Input type="date" value={h.day} onChange={(e) => setH({ ...h, day: e.target.value })} />
            <Input inputMode="decimal" placeholder={t('kg')} value={h.weight} onChange={(e) => setH({ ...h, weight: e.target.value })} />
            <Input inputMode="decimal" placeholder={t('cm')} value={h.height} onChange={(e) => setH({ ...h, height: e.target.value })} />
            <Button
              variant="outline"
              loading={busy}
              disabled={!h.weight && !h.height}
              onClick={() =>
                void run(() => api.post(`/children/${c.id}/health`, { day: h.day, weightKg: num(h.weight), heightCm: num(h.height), note: h.note }), t('Đã ghi')).then(
                  (r) => r !== undefined && setH({ ...h, weight: '', height: '', note: '' }),
                )
              }
            >
              {t('Ghi')}
            </Button>
            <Input className="col-span-4" placeholder={t('Ghi chú khám sức khỏe')} value={h.note} onChange={(e) => setH({ ...h, note: e.target.value })} />
          </div>
        </Card>
        <Card title={t('Sự cố, tai nạn')}>
          <div className="divide-y divide-slate-100 text-sm">
            {d.incidents.map((x) => (
              <div key={x.id} className="py-1.5">
                <div className="font-semibold">
                  {fmtDate(x.day)} {x.time} · {x.kind} {x.parentInformed ? <Badge color="emerald">{t('Đã báo phụ huynh')}</Badge> : <Badge color="amber">{t('Chưa báo phụ huynh')}</Badge>}
                </div>
                <div>{x.description}</div>
                {x.action && <div className="text-slate-600">{t('Xử lý')}: {x.action}</div>}
              </div>
            ))}
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2">
            <Input type="date" value={inc.day} onChange={(e) => setInc({ ...inc, day: e.target.value })} />
            <Input type="time" value={inc.time} onChange={(e) => setInc({ ...inc, time: e.target.value })} />
            <Input placeholder={t('Loại (ngã, sốt…)')} value={inc.kind} onChange={(e) => setInc({ ...inc, kind: e.target.value })} />
            <Textarea className="col-span-3" rows={2} placeholder={t('Mô tả')} value={inc.description} onChange={(e) => setInc({ ...inc, description: e.target.value })} />
            <Input className="col-span-3" placeholder={t('Cách xử lý')} value={inc.action} onChange={(e) => setInc({ ...inc, action: e.target.value })} />
            <label className="col-span-2 flex items-center gap-2 text-sm">
              <input type="checkbox" checked={inc.parentInformed} onChange={(e) => setInc({ ...inc, parentInformed: e.target.checked })} />
              {t('Đã báo phụ huynh')}
            </label>
            <Button
              variant="outline"
              loading={busy}
              disabled={!inc.kind || !inc.description}
              onClick={() => void run(() => api.post('/incidents', { childId: c.id, ...inc }), t('Đã ghi sự cố')).then((r) => r !== undefined && setInc({ ...inc, kind: '', description: '', action: '' }))}
            >
              {t('Ghi sự cố')}
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
}
