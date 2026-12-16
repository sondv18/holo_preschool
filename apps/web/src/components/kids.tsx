// SPDX-License-Identifier: GPL-3.0-or-later
// Thành phần dùng chung của lõi mầm non: biểu mẫu lớp, trẻ, người đón (có ảnh), lý do, phiếu thu.
import { useState, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AGE_GROUP_LABELS,
  AGE_GROUPS,
  GENDER_LABELS,
  GENDERS,
  PAY_METHOD_LABELS,
  PAY_METHODS,
  type BranchDto,
  type ChildDto,
  type ClassDto,
  type DayState,
  type GuardianDto,
  type PayMethod,
  type PaymentDto,
  type RoomDto,
  type SchoolYearDto,
  type ServiceDto,
  type StaffDto,
} from '@preschool/shared';
import { api, errMsg } from '../lib/api.ts';
import { t } from '../lib/i18n.ts';
import { fmtVnd } from '../lib/format.ts';
import { newKey } from '../lib/live.ts';
import { printUrl } from '../lib/print.ts';
import { toast } from '../lib/store.ts';
import { Button, Field, Input, Modal, Select, Switch, Textarea } from './ui.tsx';
import { QrImage } from './QrImage.tsx';

export const STATE_COLORS: Record<DayState, string> = { present: 'emerald', out: 'blue', notice: 'amber', absent: 'red', pending: 'slate' };
export const CHILD_STATUS_COLORS: Record<string, string> = { pending: 'amber', active: 'emerald', reserved: 'violet', withdrawn: 'slate', graduated: 'blue' };

/** Số tiền nhập tay: bỏ dấu chấm / phẩy ngăn cách. */
export const parseMoney = (s: string): number => Number(s.replace(/[^\d-]/g, '')) || 0;
export const moneyText = (n: number) => (n ? n.toLocaleString('vi-VN') : '');
/** Tuổi hiển thị: 2 tuổi 5 tháng. */
export const ageText = (m: number) => (m >= 12 ? t('{y} tuổi {m} tháng', { y: Math.floor(m / 12), m: m % 12 }) : t('{m} tháng', { m }));

/** Chạy một thao tác gọi API: bật trạng thái chờ, báo lỗi, tải lại dữ liệu liên quan. */
export function useAct() {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const run = async <T,>(fn: () => Promise<T>, ok?: string): Promise<T | undefined> => {
    setBusy(true);
    try {
      const r = await fn();
      if (ok) toast(ok, 'ok');
      for (const k of ['classes', 'class', 'children', 'child', 'roll', 'meals', 'menu', 'overview', 'debts', 'payments', 'notice', 'childFees', 'years', 'services', 'rooms', 'branches', 'audit'])
        void qc.invalidateQueries({ queryKey: [k] });
      return r;
    } catch (e) {
      toast(errMsg(e), 'error');
      return undefined;
    } finally {
      setBusy(false);
    }
  };
  return { busy, run };
}

/** Danh mục dùng cho các ô chọn. */
export function useCatalog() {
  const years = useQuery({ queryKey: ['years'], queryFn: () => api.get<SchoolYearDto[]>('/school-years') });
  const branches = useQuery({ queryKey: ['branches'], queryFn: () => api.get<BranchDto[]>('/branches') });
  const rooms = useQuery({ queryKey: ['rooms'], queryFn: () => api.get<RoomDto[]>('/rooms') });
  const staff = useQuery({ queryKey: ['staff'], queryFn: () => api.get<StaffDto[]>('/staff') });
  const services = useQuery({ queryKey: ['services'], queryFn: () => api.get<ServiceDto[]>('/services') });
  return {
    years: years.data ?? [],
    branches: branches.data ?? [],
    rooms: rooms.data ?? [],
    services: services.data ?? [],
    teachers: (staff.data ?? []).filter((s) => s.isTeacher && s.active),
    ready: !!years.data && !!branches.data && !!rooms.data && !!staff.data,
  };
}

/** Hộp thoại nhập lý do (hủy, chuyển lớp, thôi học…), có thể thêm ô khác qua children. */
export function ReasonDialog({ title, label, onClose, onSubmit, busy, children, danger }: { title: ReactNode; label?: string; onClose: () => void; onSubmit: (reason: string) => void; busy?: boolean; children?: ReactNode; danger?: boolean }) {
  const [reason, setReason] = useState('');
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
          <Button variant={danger ? 'danger' : 'primary'} loading={busy} disabled={!reason.trim()} onClick={() => onSubmit(reason.trim())}>
            {t('Xác nhận')}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        {children}
        <Field label={label ?? t('Lý do')}>
          <Textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} autoFocus />
        </Field>
        <p className="text-xs text-slate-500">{t('Lý do được ghi vào nhật ký thao tác cùng tên người làm và thời điểm.')}</p>
      </div>
    </Modal>
  );
}

/** Thu nhỏ ảnh ở trình duyệt (cạnh dài 320 px, JPEG) trước khi gửi lên máy chủ. */
async function shrink(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, fail) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = fail;
      i.src = url;
    });
    const k = Math.min(1, 320 / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * k);
    c.height = Math.round(img.height * k);
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.8);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function Avatar({ src, name, size = 48 }: { src: string | null | undefined; name: string; size?: number }) {
  return src ? (
    <img src={src} alt={name} className="shrink-0 rounded-lg object-cover" style={{ width: size, height: size }} />
  ) : (
    <div className="flex shrink-0 items-center justify-center rounded-lg bg-brand-100 font-semibold text-brand-700" style={{ width: size, height: size }}>
      {name.trim().split(/\s+/).at(-1)?.[0] ?? '?'}
    </div>
  );
}

export function PhotoInput({ value, onChange, name }: { value: string | null; onChange: (v: string | null) => void; name: string }) {
  return (
    <div className="flex items-center gap-3">
      <Avatar src={value} name={name || '?'} size={72} />
      <div className="flex flex-col gap-1">
        <label className="cursor-pointer text-sm font-semibold text-brand-700 hover:underline">
          {t('Chọn ảnh')}
          <input
            type="file"
            accept="image/*"
            className="hidden"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (f) onChange(await shrink(f).catch(() => null));
              e.target.value = '';
            }}
          />
        </label>
        {value && (
          <button type="button" className="text-left text-xs text-red-600 hover:underline" onClick={() => onChange(null)}>
            {t('Xóa ảnh')}
          </button>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- lớp
export function ClassForm({ c, onClose }: { c: ClassDto | null; onClose: () => void }) {
  const cat = useCatalog();
  const { busy, run } = useAct();
  const [f, setF] = useState({
    code: c?.code ?? '',
    name: c?.name ?? '',
    schoolYearId: c?.schoolYearId ?? cat.years.find((y) => y.active)?.id ?? '',
    branchId: c?.branchId ?? cat.branches[0]?.id ?? '',
    roomId: c?.roomId ?? '',
    ageGroup: c?.ageGroup ?? 'small',
    teacherId: c?.teacherId ?? '',
    assistantId: c?.assistantId ?? '',
    capacity: c?.capacity ?? 25,
    tuition: c?.tuition ?? 0,
    mealPrice: c?.mealPrice ?? 0,
    active: c?.active ?? true,
    note: c?.note ?? '',
  });
  const set = (p: Partial<typeof f>) => setF({ ...f, ...p });
  const save = async () => {
    const body = { ...f, schoolYearId: f.schoolYearId || cat.years[0]?.id, branchId: f.branchId || cat.branches[0]?.id };
    const r = await run(() => (c ? api.put(`/classes/${c.id}`, body) : api.post('/classes', body)), t('Đã lưu lớp'));
    if (r) onClose();
  };
  return (
    <Modal
      open
      onClose={onClose}
      wide
      title={c ? t('Sửa lớp {n}', { n: c.name }) : t('Thêm lớp')}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t('Đóng')}
          </Button>
          <Button loading={busy} onClick={() => void save()}>
            {t('Lưu')}
          </Button>
        </>
      }
    >
      {!cat.years.length && <p className="mb-3 rounded bg-amber-50 p-2 text-sm text-amber-800">{t('Chưa có năm học: vào Danh mục để thêm năm học trước.')}</p>}
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label={t('Mã lớp')}>
          <Input value={f.code} onChange={(e) => set({ code: e.target.value })} autoFocus />
        </Field>
        <Field label={t('Tên lớp')}>
          <Input value={f.name} onChange={(e) => set({ name: e.target.value })} />
        </Field>
        <Field label={t('Khối')}>
          <Select value={f.ageGroup} onChange={(e) => set({ ageGroup: e.target.value as typeof f.ageGroup })}>
            {AGE_GROUPS.map((g) => (
              <option key={g} value={g}>
                {t(AGE_GROUP_LABELS[g])}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('Năm học')}>
          <Select value={f.schoolYearId} onChange={(e) => set({ schoolYearId: e.target.value })}>
            {cat.years.map((y) => (
              <option key={y.id} value={y.id}>
                {y.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('Cơ sở')}>
          <Select value={f.branchId} onChange={(e) => set({ branchId: e.target.value, roomId: '' })}>
            {cat.branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('Phòng')}>
          <Select value={f.roomId} onChange={(e) => set({ roomId: e.target.value })}>
            <option value="">—</option>
            {cat.rooms
              .filter((r) => r.active && (!f.branchId || r.branchId === f.branchId))
              .map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
          </Select>
        </Field>
        <Field label={t('Giáo viên chủ nhiệm')}>
          <Select value={f.teacherId} onChange={(e) => set({ teacherId: e.target.value })}>
            <option value="">—</option>
            {cat.teachers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('Giáo viên phụ')}>
          <Select value={f.assistantId} onChange={(e) => set({ assistantId: e.target.value })}>
            <option value="">—</option>
            {cat.teachers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('Sĩ số tối đa')}>
          <Input type="number" value={f.capacity} onChange={(e) => set({ capacity: Number(e.target.value) || 0 })} />
        </Field>
        <Field label={t('Học phí tháng')}>
          <Input inputMode="numeric" value={moneyText(f.tuition)} onChange={(e) => set({ tuition: parseMoney(e.target.value) })} />
        </Field>
        <Field label={t('Tiền ăn một ngày')}>
          <Input inputMode="numeric" value={moneyText(f.mealPrice)} onChange={(e) => set({ mealPrice: parseMoney(e.target.value) })} />
        </Field>
        <Field label={t('Đang hoạt động')}>
          <Switch checked={f.active} onChange={(v) => set({ active: v })} />
        </Field>
        <Field label={t('Ghi chú')} className="sm:col-span-3">
          <Input value={f.note} onChange={(e) => set({ note: e.target.value })} />
        </Field>
      </div>
    </Modal>
  );
}

// ---------------------------------------------------------------- trẻ
export function ChildForm({ c, onClose, onSaved }: { c: (ChildDto & { photo?: string | null }) | null; onClose: () => void; onSaved?: (c: ChildDto) => void }) {
  const cat = useCatalog();
  const { busy, run } = useAct();
  const [f, setF] = useState({
    name: c?.name ?? '',
    nickname: c?.nickname ?? '',
    gender: c?.gender ?? ('f' as 'm' | 'f'),
    birthDay: c?.birthDay ?? '',
    branchId: c?.branchId ?? '',
    address: c?.address ?? '',
    allergies: (c?.allergies ?? []).join(', '),
    allergyNote: c?.allergyNote ?? '',
    healthNote: c?.healthNote ?? '',
    note: c?.note ?? '',
    photo: c?.photo ?? null,
  });
  const set = (p: Partial<typeof f>) => setF({ ...f, ...p });
  const save = async () => {
    const body = { ...f, branchId: f.branchId || null, allergies: f.allergies.split(/[,;]/).map((x) => x.trim()).filter(Boolean) };
    const r = await run(() => (c ? api.put<ChildDto>(`/children/${c.id}`, body) : api.post<ChildDto>('/children', body)), t('Đã lưu hồ sơ trẻ'));
    if (r) {
      onSaved?.(r);
      onClose();
    }
  };
  return (
    <Modal
      open
      onClose={onClose}
      wide
      title={c ? t('Sửa hồ sơ {n}', { n: c.name }) : t('Thêm trẻ')}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t('Đóng')}
          </Button>
          <Button loading={busy} onClick={() => void save()}>
            {t('Lưu')}
          </Button>
        </>
      }
    >
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="sm:col-span-3">
          <PhotoInput value={f.photo} onChange={(v) => set({ photo: v })} name={f.name} />
        </div>
        <Field label={t('Họ tên trẻ')}>
          <Input value={f.name} onChange={(e) => set({ name: e.target.value })} autoFocus />
        </Field>
        <Field label={t('Tên gọi ở nhà')}>
          <Input value={f.nickname} onChange={(e) => set({ nickname: e.target.value })} />
        </Field>
        <Field label={t('Giới tính')}>
          <Select value={f.gender} onChange={(e) => set({ gender: e.target.value as 'm' | 'f' })}>
            {GENDERS.map((g) => (
              <option key={g} value={g}>
                {t(GENDER_LABELS[g])}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('Ngày sinh')}>
          <Input type="date" value={f.birthDay} onChange={(e) => set({ birthDay: e.target.value })} />
        </Field>
        <Field label={t('Cơ sở')}>
          <Select value={f.branchId} onChange={(e) => set({ branchId: e.target.value })}>
            <option value="">—</option>
            {cat.branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('Địa chỉ')}>
          <Input value={f.address} onChange={(e) => set({ address: e.target.value })} />
        </Field>
        <Field label={t('Dị ứng thực phẩm')} hint={t('Cách nhau bằng dấu phẩy, ví dụ: tôm, sữa bò, đậu phộng')} className="sm:col-span-3">
          <Input value={f.allergies} onChange={(e) => set({ allergies: e.target.value })} />
        </Field>
        <Field label={t('Ghi chú dị ứng')} className="sm:col-span-3">
          <Input value={f.allergyNote} onChange={(e) => set({ allergyNote: e.target.value })} />
        </Field>
        <Field label={t('Lưu ý sức khỏe')} className="sm:col-span-3">
          <Textarea rows={2} value={f.healthNote} onChange={(e) => set({ healthNote: e.target.value })} />
        </Field>
        <Field label={t('Ghi chú')} className="sm:col-span-3">
          <Input value={f.note} onChange={(e) => set({ note: e.target.value })} />
        </Field>
      </div>
    </Modal>
  );
}

export function GuardianForm({ childId, g, onClose }: { childId: string; g: GuardianDto | null; onClose: () => void }) {
  const { busy, run } = useAct();
  const [f, setF] = useState({
    name: g?.name ?? '',
    relation: g?.relation ?? '',
    phone: g?.phone ?? '',
    isPrimary: g?.isPrimary ?? false,
    canPickup: g?.canPickup ?? true,
    idNote: g?.idNote ?? '',
    validUntil: g?.validUntil ?? '',
    note: g?.note ?? '',
    photo: g?.photo ?? null,
    active: g?.active ?? true,
  });
  const set = (p: Partial<typeof f>) => setF({ ...f, ...p });
  const save = async () => {
    const r = await run(() => (g ? api.put(`/children/${childId}/guardians/${g.id}`, f) : api.post(`/children/${childId}/guardians`, f)), t('Đã lưu'));
    if (r) onClose();
  };
  return (
    <Modal
      open
      onClose={onClose}
      title={g ? t('Sửa người giám hộ') : t('Thêm phụ huynh / người đón')}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t('Đóng')}
          </Button>
          <Button loading={busy} onClick={() => void save()}>
            {t('Lưu')}
          </Button>
        </>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <PhotoInput value={f.photo} onChange={(v) => set({ photo: v })} name={f.name} />
          <p className="mt-1 text-xs text-slate-500">{t('Ảnh giúp giáo viên đối chiếu khi giao trẻ.')}</p>
        </div>
        <Field label={t('Họ tên')}>
          <Input value={f.name} onChange={(e) => set({ name: e.target.value })} autoFocus />
        </Field>
        <Field label={t('Quan hệ với trẻ')}>
          <Input value={f.relation} placeholder={t('Mẹ, bố, bà ngoại…')} onChange={(e) => set({ relation: e.target.value })} />
        </Field>
        <Field label={t('Số điện thoại')}>
          <Input value={f.phone} onChange={(e) => set({ phone: e.target.value })} />
        </Field>
        <Field label={t('Giấy tờ đối chiếu')} hint={t('Ví dụ: 4 số cuối CCCD')}>
          <Input value={f.idNote} onChange={(e) => set({ idNote: e.target.value })} />
        </Field>
        <Field label={t('Ủy quyền đến ngày')} hint={t('Để trống nếu không giới hạn')}>
          <Input type="date" value={f.validUntil} onChange={(e) => set({ validUntil: e.target.value })} />
        </Field>
        <Field label={t('Ghi chú')}>
          <Input value={f.note} onChange={(e) => set({ note: e.target.value })} />
        </Field>
        <div className="flex flex-wrap gap-4 sm:col-span-2">
          <label className="flex items-center gap-2 text-sm">
            <Switch checked={f.canPickup} onChange={(v) => set({ canPickup: v })} /> {t('Được đón trẻ')}
          </label>
          <label className="flex items-center gap-2 text-sm">
            <Switch checked={f.isPrimary} onChange={(v) => set({ isPrimary: v })} /> {t('Liên lạc chính')}
          </label>
          <label className="flex items-center gap-2 text-sm">
            <Switch checked={f.active} onChange={(v) => set({ active: v })} /> {t('Đang dùng')}
          </label>
        </div>
      </div>
    </Modal>
  );
}

// ---------------------------------------------------------------- thu tiền
export function ReceiptDialog({ childId, balance, onClose }: { childId: string; balance: number; onClose: () => void }) {
  const { busy, run } = useAct();
  const [key] = useState(newKey);
  const [f, setF] = useState({ amount: Math.max(0, balance), method: 'cash' as PayMethod, note: '' });
  const [done, setDone] = useState<PaymentDto | null>(null);
  const qr = useQuery({
    queryKey: ['vietqr', f.amount],
    queryFn: () => api.get<{ payload: string | null; accountNo?: string; accountName?: string }>(`/vietqr?amount=${f.amount}&content=Hoc%20phi`),
    enabled: f.method === 'transfer' && f.amount > 0,
  });
  const save = async () => {
    const r = await run(() => api.post<PaymentDto>('/fees/receipts', { clientKey: key, childId, amount: f.amount, method: f.method, note: f.note }), t('Đã lập phiếu thu'));
    if (r) setDone(r);
  };
  return (
    <Modal
      open
      onClose={onClose}
      title={done ? t('Phiếu thu {c}', { c: done.code }) : t('Thu học phí')}
      footer={
        done ? (
          <>
            <Button variant="secondary" onClick={onClose}>
              {t('Đóng')}
            </Button>
            <Button onClick={() => void printUrl(`/print/receipt/${done.id}`)}>{t('In phiếu thu')}</Button>
          </>
        ) : (
          <>
            <Button variant="secondary" onClick={onClose}>
              {t('Đóng')}
            </Button>
            <Button loading={busy} disabled={f.amount <= 0} onClick={() => void save()}>
              {t('Lập phiếu thu')}
            </Button>
          </>
        )
      }
    >
      {done ? (
        <p className="text-sm">{t('Đã thu {a} bằng {m}.', { a: fmtVnd(done.amount), m: t(PAY_METHOD_LABELS[done.method]) })}</p>
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-slate-600">{balance > 0 ? t('Còn phải nộp {a}.', { a: fmtVnd(balance) }) : t('Không còn nợ, phần thu thêm được tính là tiền dư.')}</p>
          <Field label={t('Số tiền')}>
            <Input inputMode="numeric" value={moneyText(f.amount)} onChange={(e) => setF({ ...f, amount: parseMoney(e.target.value) })} autoFocus />
          </Field>
          <Field label={t('Hình thức')}>
            <div className="flex gap-2">
              {PAY_METHODS.map((m) => (
                <Button key={m} size="sm" variant={f.method === m ? 'primary' : 'outline'} onClick={() => setF({ ...f, method: m })}>
                  {t(PAY_METHOD_LABELS[m])}
                </Button>
              ))}
            </div>
          </Field>
          <Field label={t('Ghi chú')}>
            <Input value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />
          </Field>
          {f.method === 'transfer' && qr.data?.payload && (
            <div className="flex items-center gap-3 rounded-lg border border-slate-200 p-2">
              <QrImage text={qr.data.payload} size={140} />
              <div className="text-sm text-slate-600">
                <div>{t('Phụ huynh quét mã để chuyển đúng số tiền.')}</div>
                <div className="font-semibold">{qr.data.accountNo}</div>
                <div>{qr.data.accountName}</div>
              </div>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
