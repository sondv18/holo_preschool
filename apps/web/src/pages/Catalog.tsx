// SPDX-License-Identifier: GPL-3.0-or-later
// Danh mục: năm học, phụ phí (đồ dùng, ngoại khóa, xe), phòng học, cơ sở.
import { useState } from 'react';
import { SERVICE_KINDS, SERVICE_KIND_LABELS, type BranchDto, type RoomDto, type SchoolYearDto, type ServiceDto, type ServiceKind } from '@preschool/shared';
import { api } from '../lib/api.ts';
import { t } from '../lib/i18n.ts';
import { fmtDate, fmtVnd } from '../lib/format.ts';
import { useApp } from '../lib/store.ts';
import { Badge, Button, Card, Field, Input, Loading, Modal, PageHeader, Select, Tabs } from '../components/ui.tsx';
import { parseMoney, useAct, useCatalog } from '../components/kids.tsx';

type Tab = 'years' | 'services' | 'rooms' | 'branches';
type Edit = { kind: 'year'; v: SchoolYearDto | null } | { kind: 'service'; v: ServiceDto | null } | { kind: 'room'; v: RoomDto | null } | { kind: 'branch'; v: BranchDto | null } | null;

export default function Catalog() {
  const can = useApp((s) => s.can)('catalog.manage');
  const cat = useCatalog();
  const [tab, setTab] = useState<Tab>('years');
  const [edit, setEdit] = useState<Edit>(null);
  if (!cat.ready) return <Loading />;
  const add = () =>
    setEdit(tab === 'years' ? { kind: 'year', v: null } : tab === 'services' ? { kind: 'service', v: null } : tab === 'rooms' ? { kind: 'room', v: null } : { kind: 'branch', v: null });
  return (
    <div>
      <PageHeader title={t('Danh mục')} actions={can && <Button data-tour="catalog-add" onClick={add}>{t('+ Thêm')}</Button>} />
      <Tabs
        tour="catalog-tabs"
        value={tab}
        onChange={setTab}
        items={[
          { id: 'years', label: t('Năm học ({n})', { n: cat.years.length }) },
          { id: 'services', label: t('Phụ phí ({n})', { n: cat.services.length }) },
          { id: 'rooms', label: t('Phòng học ({n})', { n: cat.rooms.length }) },
          { id: 'branches', label: t('Cơ sở ({n})', { n: cat.branches.length }) },
        ]}
      />
      <Card tour="catalog-list">
        <div className="divide-y divide-slate-100">
          {tab === 'years' &&
            cat.years.map((y) => (
              <button key={y.id} type="button" disabled={!can} onClick={() => setEdit({ kind: 'year', v: y })} className="flex w-full items-center gap-3 py-2 text-left hover:bg-slate-50">
                <span className="flex-1 font-medium">
                  {y.name} {!y.active && <Badge>{t('Đã kết thúc')}</Badge>}
                </span>
                <span className="text-sm text-slate-600">
                  {fmtDate(y.fromDay)} – {fmtDate(y.toDay)}
                </span>
              </button>
            ))}
          {tab === 'services' &&
            cat.services.map((v) => (
              <button key={v.id} type="button" disabled={!can} onClick={() => setEdit({ kind: 'service', v })} className="flex w-full items-center gap-3 py-2 text-left hover:bg-slate-50">
                <div className="flex-1">
                  <div className="font-medium">
                    {v.name} {!v.active && <Badge>{t('Ngừng thu')}</Badge>}
                  </div>
                  <div className="text-xs text-slate-500">
                    {t(SERVICE_KIND_LABELS[v.kind])} · {v.applyAll ? t('Mọi trẻ') : t('Trẻ đăng ký')}
                  </div>
                </div>
                <div className="w-40 text-right text-sm tabular">
                  {fmtVnd(v.amount)}
                  <div className="text-xs text-slate-500">{v.cycle === 'month' ? t('Mỗi tháng') : t('Thu một lần')}</div>
                </div>
              </button>
            ))}
          {tab === 'rooms' &&
            cat.rooms.map((r) => (
              <button key={r.id} type="button" disabled={!can} onClick={() => setEdit({ kind: 'room', v: r })} className="flex w-full items-center gap-3 py-2 text-left hover:bg-slate-50">
                <span className="flex-1 font-medium">
                  {r.name} {!r.active && <Badge>{t('Ngừng dùng')}</Badge>}
                </span>
                <span className="w-40 text-sm text-slate-600">{r.branchName}</span>
                <span className="w-28 text-right text-sm">{r.capacity ? t('{n} chỗ', { n: r.capacity }) : '—'}</span>
              </button>
            ))}
          {tab === 'branches' &&
            cat.branches.map((b) => (
              <button key={b.id} type="button" disabled={!can} onClick={() => setEdit({ kind: 'branch', v: b })} className="flex w-full items-center gap-3 py-2 text-left hover:bg-slate-50">
                <span className="flex-1 font-medium">
                  {b.name} {!b.active && <Badge>{t('Ngừng hoạt động')}</Badge>}
                </span>
                <span className="text-sm text-slate-600">{b.address}</span>
              </button>
            ))}
        </div>
      </Card>
      {edit?.kind === 'year' && <YearForm v={edit.v} onClose={() => setEdit(null)} />}
      {edit?.kind === 'service' && <ServiceForm v={edit.v} onClose={() => setEdit(null)} />}
      {edit?.kind === 'room' && <RoomForm v={edit.v} branches={cat.branches} onClose={() => setEdit(null)} />}
      {edit?.kind === 'branch' && <BranchForm v={edit.v} onClose={() => setEdit(null)} />}
    </div>
  );
}

function Dialog({ title, busy, onClose, onSave, children }: { title: string; busy: boolean; onClose: () => void; onSave: () => void; children: React.ReactNode }) {
  return (
    <Modal
      open
      onClose={onClose}
      title={title}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t('Đóng')}
          </Button>
          <Button loading={busy} onClick={onSave}>
            {t('Lưu')}
          </Button>
        </>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">{children}</div>
    </Modal>
  );
}

const Active = ({ v, on, label }: { v: boolean; on: (v: boolean) => void; label: string }) => (
  <label className="flex items-center gap-2 text-sm sm:col-span-2">
    <input type="checkbox" checked={v} onChange={(e) => on(e.target.checked)} />
    {label}
  </label>
);

function YearForm({ v, onClose }: { v: SchoolYearDto | null; onClose: () => void }) {
  const { busy, run } = useAct();
  const y = new Date().getFullYear();
  const [f, setF] = useState({ name: v?.name ?? `${y}-${y + 1}`, fromDay: v?.fromDay ?? `${y}-09-01`, toDay: v?.toDay ?? `${y + 1}-05-31`, active: v?.active ?? true });
  const save = async () => (await run(() => (v ? api.put(`/school-years/${v.id}`, f) : api.post('/school-years', f)), t('Đã lưu năm học'))) && onClose();
  return (
    <Dialog title={v ? t('Sửa năm học') : t('Thêm năm học')} busy={busy} onClose={onClose} onSave={() => void save()}>
      <Field label={t('Tên năm học')} className="sm:col-span-2">
        <Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
      </Field>
      <Field label={t('Từ ngày')}>
        <Input type="date" value={f.fromDay} onChange={(e) => setF({ ...f, fromDay: e.target.value })} />
      </Field>
      <Field label={t('Đến ngày')}>
        <Input type="date" value={f.toDay} onChange={(e) => setF({ ...f, toDay: e.target.value })} />
      </Field>
      <Active v={f.active} on={(active) => setF({ ...f, active })} label={t('Đang diễn ra')} />
    </Dialog>
  );
}

function ServiceForm({ v, onClose }: { v: ServiceDto | null; onClose: () => void }) {
  const { busy, run } = useAct();
  const [f, setF] = useState({ name: v?.name ?? '', kind: (v?.kind ?? 'supply') as ServiceKind, amount: v?.amount ?? 0, cycle: v?.cycle ?? 'month', applyAll: v?.applyAll ?? false, active: v?.active ?? true });
  const save = async () => (await run(() => (v ? api.put(`/services/${v.id}`, f) : api.post('/services', f)), t('Đã lưu khoản phí'))) && onClose();
  return (
    <Dialog title={v ? t('Sửa phụ phí') : t('Thêm phụ phí')} busy={busy} onClose={onClose} onSave={() => void save()}>
      <Field label={t('Tên khoản phí')} className="sm:col-span-2">
        <Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder={t('Xe đưa đón tuyến 1')} />
      </Field>
      <Field label={t('Loại')}>
        <Select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as ServiceKind })}>
          {SERVICE_KINDS.map((k) => (
            <option key={k} value={k}>
              {t(SERVICE_KIND_LABELS[k])}
            </option>
          ))}
        </Select>
      </Field>
      <Field label={t('Số tiền')}>
        <Input inputMode="numeric" value={f.amount.toLocaleString('vi-VN')} onChange={(e) => setF({ ...f, amount: parseMoney(e.target.value) })} />
      </Field>
      <Field label={t('Chu kỳ')} className="sm:col-span-2">
        <Select value={f.cycle} onChange={(e) => setF({ ...f, cycle: e.target.value as 'month' | 'once' })}>
          <option value="month">{t('Mỗi tháng')}</option>
          <option value="once">{t('Thu một lần')}</option>
        </Select>
      </Field>
      <Active v={f.applyAll} on={(applyAll) => setF({ ...f, applyAll })} label={t('Áp cho mọi trẻ đang học (tắt: chỉ trẻ đăng ký)')} />
      <Active v={f.active} on={(active) => setF({ ...f, active })} label={t('Đang thu')} />
    </Dialog>
  );
}

function RoomForm({ v, branches, onClose }: { v: RoomDto | null; branches: BranchDto[]; onClose: () => void }) {
  const { busy, run } = useAct();
  const [f, setF] = useState({ branchId: v?.branchId ?? branches[0]?.id ?? '', name: v?.name ?? '', capacity: v?.capacity ?? 15, active: v?.active ?? true });
  const save = async () => (await run(() => (v ? api.put(`/rooms/${v.id}`, f) : api.post('/rooms', f)), t('Đã lưu phòng học'))) && onClose();
  return (
    <Dialog title={v ? t('Sửa phòng học') : t('Thêm phòng học')} busy={busy} onClose={onClose} onSave={() => void save()}>
      <Field label={t('Tên phòng')}>
        <Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
      </Field>
      <Field label={t('Sức chứa')}>
        <Input type="number" value={f.capacity} onChange={(e) => setF({ ...f, capacity: Number(e.target.value) })} />
      </Field>
      <Field label={t('Cơ sở')} className="sm:col-span-2">
        <Select value={f.branchId} onChange={(e) => setF({ ...f, branchId: e.target.value })}>
          {branches.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </Select>
      </Field>
      <Active v={f.active} on={(active) => setF({ ...f, active })} label={t('Đang dùng')} />
    </Dialog>
  );
}

function BranchForm({ v, onClose }: { v: BranchDto | null; onClose: () => void }) {
  const { busy, run } = useAct();
  const [f, setF] = useState({ name: v?.name ?? '', address: v?.address ?? '', active: v?.active ?? true });
  const save = async () => (await run(() => (v ? api.put(`/branches/${v.id}`, f) : api.post('/branches', f)), t('Đã lưu cơ sở'))) && onClose();
  return (
    <Dialog title={v ? t('Sửa cơ sở') : t('Thêm cơ sở')} busy={busy} onClose={onClose} onSave={() => void save()}>
      <Field label={t('Tên cơ sở')} className="sm:col-span-2">
        <Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
      </Field>
      <Field label={t('Địa chỉ')} className="sm:col-span-2">
        <Input value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} />
      </Field>
      <Active v={f.active} on={(active) => setF({ ...f, active })} label={t('Đang hoạt động')} />
    </Dialog>
  );
}
