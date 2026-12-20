// SPDX-License-Identifier: GPL-3.0-or-later
// Điểm danh theo lớp trong ngày: đón trẻ vào lớp, báo nghỉ, giao trẻ cho người được ủy quyền, sổ liên lạc.
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import {
  DAY_STATE_LABELS,
  MEAL_LEVELS,
  MEAL_LEVEL_LABELS,
  NAP_LEVELS,
  NAP_LEVEL_LABELS,
  type ClassDto,
  type DailyNoteDto,
  type DayState,
  type PickupOptionDto,
  type RollItemDto,
  type RollDto,
} from '@preschool/shared';
import { api } from '../lib/api.ts';
import { t, tMsg } from '../lib/i18n.ts';
import { fmtTime, fmtVnd, todayIso } from '../lib/format.ts';
import { useApp } from '../lib/store.ts';
import { Badge, Button, Card, Empty, Field, Input, Loading, Modal, PageHeader, Select, Textarea } from '../components/ui.tsx';
import { Avatar, ReasonDialog, STATE_COLORS, ageText, useAct } from '../components/kids.tsx';

const STATES: DayState[] = ['pending', 'present', 'out', 'notice', 'absent'];

export default function Attendance() {
  const can = useApp((s) => s.can);
  const [sp, setSp] = useSearchParams();
  const classes = useQuery({ queryKey: ['classes'], queryFn: () => api.get<ClassDto[]>('/classes') });
  const active = (classes.data ?? []).filter((c) => c.active);
  const classId = sp.get('classId') ?? '';
  const day = sp.get('day') ?? todayIso();
  const today = day === todayIso();
  const set = (k: string, v: string) => {
    const n = new URLSearchParams(sp);
    n.set(k, v);
    setSp(n, { replace: true });
  };
  useEffect(() => {
    if (!classId && active.length > 0) set('classId', active[0]!.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classId, active.length]);
  const roll = useQuery({ queryKey: ['roll', classId, day], queryFn: () => api.get<RollDto>(`/attendance?classId=${classId}&day=${day}`), enabled: !!classId });
  // Hướng dẫn: bước đầu màn chỉ có khi danh sách đã tải (hoặc biết chắc chưa có lớp), để bộ đếm "Bước x/y" và các bước
  // có điều kiện (đếm trạng thái, danh sách trẻ) tính đúng cả khi bấm ❓ lúc đang tải.
  const tourReady = !!classes.data && (active.length === 0 || !!roll.data);
  const [filter, setFilter] = useState<DayState | ''>('');
  const [out, setOut] = useState<RollItemDto | null>(null);
  const [note, setNote] = useState<RollItemDto | null>(null);
  const [undo, setUndo] = useState<RollItemDto | null>(null);
  const [leave, setLeave] = useState<RollItemDto | null>(null);
  const { busy, run } = useAct();
  const r = roll.data;
  return (
    <div>
      <PageHeader
        title={t('Điểm danh')}
        subtitle={r ? t('{c} · giờ đón muộn nhất {h}', { c: r.className, h: r.pickupEnd }) : undefined}
        actions={
          <>
            <Select data-tour={tourReady ? 'attendance-pick' : undefined} value={classId} onChange={(e) => set('classId', e.target.value)}>
              {active.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} · {c.name}
                </option>
              ))}
            </Select>
            <Input type="date" className="w-44!" value={day} max={todayIso()} onChange={(e) => set('day', e.target.value || todayIso())} />
          </>
        }
      />
      {classes.data && active.length === 0 && (
        <Empty title={t('Chưa có lớp')}>{can('class.manage') ? <Link to="/classes">{t('Tạo lớp ở màn Lớp học.')}</Link> : t('Bạn chưa được phân công lớp nào.')}</Empty>
      )}
      {classId && !r && <Loading />}
      {r && (
        <>
          <div data-tour="attendance-counts" className="mb-4 flex flex-wrap gap-2">
            <button type="button" onClick={() => setFilter('')}>
              <Badge color={filter === '' ? 'blue' : 'slate'}>
                {t('Tất cả')} {r.counts.total}
              </Badge>
            </button>
            {STATES.map((s) => (
              <button key={s} type="button" onClick={() => setFilter(filter === s ? '' : s)}>
                <Badge color={filter === s || filter === '' ? STATE_COLORS[s] : 'slate'}>
                  {t(DAY_STATE_LABELS[s])} {r.counts[s]}
                </Badge>
              </button>
            ))}
          </div>
          {!today && <p className="mb-3 text-sm text-amber-700">{t('Đang xem ngày đã qua: chỉ xem, không đón trả.')}</p>}
          <div data-tour="attendance-roll" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {r.items
              .filter((i) => !filter || i.state === filter)
              .map((i) => (
                <Card key={i.childId} className={i.allergies.length ? 'ring-1 ring-red-200' : ''}>
                  <div className="flex items-start gap-3">
                    <Avatar src={null} name={i.name} size={40} />
                    <div className="min-w-0 flex-1">
                      <Link to={`/children/${i.childId}`} className="font-semibold hover:underline">
                        {i.name}
                      </Link>
                      {i.nickname && <span className="ml-1 text-sm text-slate-500">({i.nickname})</span>}
                      <div className="text-xs text-slate-500">
                        {i.code} · {ageText(i.ageMonths)}
                      </div>
                      {i.allergies.length > 0 && <div className="text-xs font-semibold text-red-700">{t('Dị ứng: {a}', { a: i.allergies.join(', ') })}</div>}
                    </div>
                    <Badge color={STATE_COLORS[i.state]}>{t(DAY_STATE_LABELS[i.state])}</Badge>
                  </div>
                  <div className="mt-2 space-y-0.5 text-xs text-slate-600">
                    {i.checkInAt && (
                      <div>
                        {t('Đến {t}', { t: fmtTime(i.checkInAt) })} {i.broughtBy && `· ${i.broughtBy}`} {i.checkInBy && `· ${t('nhận: {n}', { n: i.checkInBy })}`}
                      </div>
                    )}
                    {i.checkOutAt && (
                      <div>
                        {t('Về {t}', { t: fmtTime(i.checkOutAt) })} · {i.pickupName} ({i.pickupRelation}) {i.checkOutBy && `· ${t('giao: {n}', { n: i.checkOutBy })}`}
                      </div>
                    )}
                    {i.lateMinutes > 0 && (
                      <div className="font-semibold text-red-700">
                        {t('Đón muộn {m} phút', { m: i.lateMinutes })} {i.lateFee > 0 && `· ${fmtVnd(i.lateFee)}`}
                      </div>
                    )}
                    {i.leaveReason && <div>{t('Lý do nghỉ: {r}', { r: i.leaveReason })}</div>}
                    {i.note && <div>{i.note}</div>}
                  </div>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {today && (i.state === 'pending' || i.state === 'notice' || i.state === 'absent') && (
                      <Button size="sm" loading={busy} onClick={() => void run(() => api.post('/attendance/in', { childId: i.childId, day }), t('Đã đón {n} vào lớp', { n: i.name }))}>
                        {t('Đến lớp')}
                      </Button>
                    )}
                    {today && i.state === 'present' && (
                      <Button size="sm" onClick={() => setOut(i)}>
                        {t('Giao trẻ')}
                      </Button>
                    )}
                    {i.state === 'pending' && (
                      <>
                        <Button size="sm" variant="outline" onClick={() => setLeave(i)}>
                          {t('Báo nghỉ')}
                        </Button>
                        <Button size="sm" variant="ghost" loading={busy} onClick={() => void run(() => api.post('/attendance/absent', { childId: i.childId, day }), t('Đã ghi nghỉ không báo'))}>
                          {t('Nghỉ không báo')}
                        </Button>
                      </>
                    )}
                    {can('child.care') && (i.state === 'present' || i.state === 'out') && (
                      <Button size="sm" variant={i.hasDailyNote ? 'ghost' : 'outline'} onClick={() => setNote(i)}>
                        {i.hasDailyNote ? t('Sửa nhận xét') : t('Nhận xét')}
                      </Button>
                    )}
                    {can('attendance.undo') && (i.state === 'present' || i.state === 'out' || i.state === 'absent') && (
                      <Button size="sm" variant="ghost" onClick={() => setUndo(i)}>
                        {t('Hủy điểm danh')}
                      </Button>
                    )}
                  </div>
                </Card>
              ))}
          </div>
          {r.items.length === 0 && <Empty title={t('Lớp chưa có trẻ')}>{t('Xếp trẻ vào lớp ở màn Lớp học.')}</Empty>}
        </>
      )}
      {out && <PickupDialog item={out} onClose={() => setOut(null)} />}
      {note && <NoteDialog item={note} day={day} onClose={() => setNote(null)} />}
      {undo && (
        <ReasonDialog
          danger
          busy={busy}
          title={t('Hủy điểm danh của {n}', { n: undo.name })}
          onClose={() => setUndo(null)}
          onSubmit={(reason) => void run(() => api.post('/attendance/undo', { childId: undo.childId, day, reason }), t('Đã hủy điểm danh')).then((x) => x !== undefined && setUndo(null))}
        >
          <p className="text-sm text-slate-600">{t('Phí đón muộn của ngày này (nếu có) sẽ bị hủy theo.')}</p>
        </ReasonDialog>
      )}
      {leave && (
        <ReasonDialog
          busy={busy}
          title={t('Báo nghỉ cho {n}', { n: leave.name })}
          onClose={() => setLeave(null)}
          onSubmit={(reason) =>
            void run(() => api.post(`/children/${leave.childId}/leaves`, { fromDay: day, toDay: day, reason, source: t('Báo tại lớp') }), t('Đã ghi báo nghỉ')).then(
              (x) => x !== undefined && setLeave(null),
            )
          }
        >
          <p className="text-sm text-slate-600">{t('Báo trước giờ chốt suất ăn thì ngày nghỉ được hoàn tiền ăn.')}</p>
        </ReasonDialog>
      )}
    </div>
  );
}

/** Giao trẻ: chỉ chọn được người trong danh sách ủy quyền còn hiệu lực, có ảnh để đối chiếu. */
function PickupDialog({ item, onClose }: { item: RollItemDto; onClose: () => void }) {
  const { busy, run } = useAct();
  const opts = useQuery({ queryKey: ['pickup', item.childId], queryFn: () => api.get<PickupOptionDto[]>(`/attendance/pickup/${item.childId}`) });
  const [sel, setSel] = useState('');
  const [note, setNote] = useState('');
  return (
    <Modal
      open
      wide
      onClose={onClose}
      title={t('Giao {n} cho người đón', { n: item.name })}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t('Đóng')}
          </Button>
          <Button
            disabled={!sel}
            loading={busy}
            onClick={() => void run(() => api.post('/attendance/out', { childId: item.childId, guardianId: sel, note }), t('Đã giao trẻ')).then((x) => x !== undefined && onClose())}
          >
            {t('Xác nhận giao trẻ')}
          </Button>
        </>
      }
    >
      {!opts.data ? (
        <Loading />
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-slate-600">{t('Đối chiếu khuôn mặt với ảnh và giấy tờ trước khi giao. Người không có trong danh sách: không giao trẻ, báo quản lý và gọi phụ huynh.')}</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {opts.data.map((o) => (
              <button
                key={o.id}
                type="button"
                disabled={!!o.blocked}
                onClick={() => setSel(o.id)}
                className={`flex items-center gap-3 rounded-lg border p-2 text-left ${o.blocked ? 'cursor-not-allowed border-slate-200 opacity-50' : sel === o.id ? 'border-brand-600 bg-brand-50' : 'border-slate-200 hover:border-brand-400'}`}
              >
                <Avatar src={o.photo} name={o.name} size={72} />
                <div className="min-w-0 text-sm">
                  <div className="font-semibold">{o.name}</div>
                  <div className="text-slate-600">
                    {o.relation} · {o.phone}
                  </div>
                  {o.idNote && <div className="text-xs text-slate-500">{o.idNote}</div>}
                  {o.blocked && <div className="text-xs font-semibold text-red-700">{tMsg(o.blocked)}</div>}
                </div>
              </button>
            ))}
          </div>
          {opts.data.length === 0 && <p className="text-sm font-semibold text-red-700">{t('Trẻ chưa có người được ủy quyền đón. Không giao trẻ; liên hệ văn phòng.')}</p>}
          <Field label={t('Ghi chú')}>
            <Input value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
        </div>
      )}
    </Modal>
  );
}

function NoteDialog({ item, day, onClose }: { item: RollItemDto; day: string; onClose: () => void }) {
  const { busy, run } = useAct();
  const q = useQuery({ queryKey: ['note', item.childId, day], queryFn: () => api.get<{ note: DailyNoteDto | null }>(`/notes?childId=${item.childId}&day=${day}`) });
  const [f, setF] = useState<{ meal: string; nap: string; hygiene: string; activity: string; comment: string } | null>(null);
  useEffect(() => {
    if (q.data && !f) {
      const n = q.data.note;
      setF({ meal: n?.meal ?? '', nap: n?.nap ?? '', hygiene: n?.hygiene ?? '', activity: n?.activity ?? '', comment: n?.comment ?? '' });
    }
  }, [q.data, f]);
  return (
    <Modal
      open
      onClose={onClose}
      title={t('Sổ liên lạc: {n}', { n: item.name })}
      footer={
        <Button loading={busy} disabled={!f} onClick={() => void run(() => api.put('/notes', { childId: item.childId, day, ...f }), t('Đã lưu nhận xét')).then((x) => x !== undefined && onClose())}>
          {t('Lưu')}
        </Button>
      }
    >
      {!f ? (
        <Loading />
      ) : (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Field label={t('Ăn uống')}>
              <Select value={f.meal} onChange={(e) => setF({ ...f, meal: e.target.value })}>
                <option value="">—</option>
                {MEAL_LEVELS.map((m) => (
                  <option key={m} value={m}>
                    {t(MEAL_LEVEL_LABELS[m])}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t('Giấc ngủ')}>
              <Select value={f.nap} onChange={(e) => setF({ ...f, nap: e.target.value })}>
                <option value="">—</option>
                {NAP_LEVELS.map((m) => (
                  <option key={m} value={m}>
                    {t(NAP_LEVEL_LABELS[m])}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <Field label={t('Vệ sinh')}>
            <Input value={f.hygiene} onChange={(e) => setF({ ...f, hygiene: e.target.value })} />
          </Field>
          <Field label={t('Hoạt động trong ngày')}>
            <Textarea rows={2} value={f.activity} onChange={(e) => setF({ ...f, activity: e.target.value })} />
          </Field>
          <Field label={t('Nhận xét của cô')}>
            <Textarea rows={3} value={f.comment} onChange={(e) => setF({ ...f, comment: e.target.value })} />
          </Field>
        </div>
      )}
    </Modal>
  );
}
