// SPDX-License-Identifier: GPL-3.0-or-later
// Học phí của một trẻ: khoản phải thu, phiếu thu / hoàn, miễn giảm, phụ phí đăng ký, phiếu báo phí.
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  CHARGE_KIND_LABELS,
  PAY_METHOD_LABELS,
  PAY_METHODS,
  SERVICE_KIND_LABELS,
  type ChargeDto,
  type ChildServiceDto,
  type DiscountDto,
  type PayMethod,
  type PaymentDto,
} from '@preschool/shared';
import { api } from '../lib/api.ts';
import { t } from '../lib/i18n.ts';
import { fmtDate, fmtVnd } from '../lib/format.ts';
import { newKey } from '../lib/live.ts';
import { printUrl } from '../lib/print.ts';
import { useApp } from '../lib/store.ts';
import { Badge, Button, Card, Field, Input, Loading, Select } from './ui.tsx';
import { ReasonDialog, ReceiptDialog, moneyText, parseMoney, useAct, useCatalog } from './kids.tsx';

export interface ChildFeesDto {
  child: { id: string; code: string; name: string; className: string | null; parentName: string; parentPhone: string; status: string };
  charges: ChargeDto[];
  payments: PaymentDto[];
  discounts: DiscountDto[];
  services: ChildServiceDto[];
  totals: { charged: number; paid: number; refunded: number; balance: number };
}

const thisPeriod = () => new Date().toISOString().slice(0, 7);

export function ChildFees({ childId }: { childId: string }) {
  const can = useApp((s) => s.can);
  const cat = useCatalog();
  const { busy, run } = useAct();
  const q = useQuery({ queryKey: ['childFees', childId], queryFn: () => api.get<ChildFeesDto>(`/fees/children/${childId}`) });
  const [receipt, setReceipt] = useState(false);
  const [voidCharge, setVoidCharge] = useState<ChargeDto | null>(null);
  const [voidPay, setVoidPay] = useState<PaymentDto | null>(null);
  const [voidDisc, setVoidDisc] = useState<DiscountDto | null>(null);
  const [adjust, setAdjust] = useState(false);
  const [adjAmount, setAdjAmount] = useState(0);
  const [refund, setRefund] = useState(false);
  const [refAmount, setRefAmount] = useState(0);
  const [refMethod, setRefMethod] = useState<PayMethod>('cash');
  const [disc, setDisc] = useState({ kind: 'percent' as 'percent' | 'amount', value: 0, reason: '', fromPeriod: thisPeriod(), toPeriod: '' });
  const [svc, setSvc] = useState({ serviceId: '', fromPeriod: thisPeriod() });
  const [period, setPeriod] = useState(thisPeriod());
  if (!q.data) return <Loading />;
  const d = q.data;
  const reload = () => void q.refetch();
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-4">
        {[
          [t('Phải thu'), d.totals.charged],
          [t('Đã thu'), d.totals.paid],
          [t('Đã hoàn'), d.totals.refunded],
          [d.totals.balance >= 0 ? t('Còn nợ') : t('Tiền dư'), Math.abs(d.totals.balance)],
        ].map(([l, v]) => (
          <Card key={l as string}>
            <div className="text-xs text-slate-500">{l}</div>
            <div className="text-xl font-bold tabular">{fmtVnd(v as number)}</div>
          </Card>
        ))}
      </div>
      <div className="flex flex-wrap items-end gap-2">
        {can('fee.collect') && <Button onClick={() => setReceipt(true)}>{t('Thu tiền')}</Button>}
        <Input type="month" className="w-40" value={period} onChange={(e) => setPeriod(e.target.value)} />
        <Button variant="outline" onClick={() => void printUrl(`/print/notice/${childId}?period=${period}`)}>
          {t('In phiếu báo phí')}
        </Button>
        {can('fee.void') && (
          <Button variant="outline" onClick={() => setAdjust(true)}>
            {t('Điều chỉnh')}
          </Button>
        )}
        {can('fee.refund') && d.totals.balance < 0 && (
          <Button variant="outline" onClick={() => setRefund(true)}>
            {t('Hoàn tiền dư')}
          </Button>
        )}
      </div>

      <Card title={t('Khoản phải thu')}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-slate-500">
              <tr>
                <th className="py-1">{t('Kỳ')}</th>
                <th>{t('Khoản')}</th>
                <th>{t('Diễn giải')}</th>
                <th className="text-right">{t('Số tiền')}</th>
                <th className="text-right">{t('Miễn giảm')}</th>
                <th className="text-right">{t('Thành tiền')}</th>
                <th />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {d.charges.map((c) => (
                <tr key={c.id} className={c.status === 'void' ? 'text-slate-400 line-through' : ''}>
                  <td className="py-1.5">{c.period}</td>
                  <td>{t(CHARGE_KIND_LABELS[c.kind])}</td>
                  <td className="text-xs text-slate-500">
                    {c.note}
                    {c.discountReason && ` · ${c.discountReason}`}
                    {c.voidReason && ` · ${t('Hủy: {r}', { r: c.voidReason })}`}
                  </td>
                  <td className="text-right tabular">{fmtVnd(c.amount)}</td>
                  <td className="text-right tabular">{c.discount ? fmtVnd(c.discount) : ''}</td>
                  <td className="text-right font-medium tabular">{fmtVnd(c.net)}</td>
                  <td className="text-right">
                    {can('fee.void') && c.status === 'open' && (
                      <Button size="xs" variant="ghost" onClick={() => setVoidCharge(c)}>
                        {t('Hủy')}
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {d.charges.length === 0 && <p className="py-2 text-sm text-slate-500">{t('Chưa có khoản phải thu. Lập phí tháng ở màn Học phí.')}</p>}
        </div>
      </Card>

      <Card title={t('Phiếu thu, phiếu hoàn')}>
        <div className="divide-y divide-slate-100 text-sm">
          {d.payments.map((p) => (
            <div key={p.id} className={`flex flex-wrap items-center gap-3 py-1.5 ${p.status === 'void' ? 'text-slate-400 line-through' : ''}`}>
              <span className="w-32 font-medium">{p.code}</span>
              <span className="w-24">{fmtDate(p.day)}</span>
              <span className="w-28">{t(PAY_METHOD_LABELS[p.method])}</span>
              <span className="flex-1 text-xs text-slate-500">{p.note}</span>
              <span className={`w-32 text-right tabular ${p.kind === 'refund' ? 'text-red-600' : ''}`}>{(p.kind === 'refund' ? '−' : '') + fmtVnd(p.amount)}</span>
              <Button size="xs" variant="ghost" onClick={() => void printUrl(`/print/receipt/${p.id}`)}>
                {t('In')}
              </Button>
              {can('fee.void') && p.status === 'done' && (
                <Button size="xs" variant="ghost" onClick={() => setVoidPay(p)}>
                  {t('Hủy')}
                </Button>
              )}
            </div>
          ))}
          {d.payments.length === 0 && <p className="py-2 text-slate-500">{t('Chưa có phiếu thu.')}</p>}
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title={t('Miễn giảm học phí')}>
          <div className="space-y-1 text-sm">
            {d.discounts.map((x) => (
              <div key={x.id} className={`flex items-center gap-2 ${x.status === 'void' ? 'text-slate-400 line-through' : ''}`}>
                <span className="flex-1">
                  {x.kind === 'percent' ? `${x.value}%` : fmtVnd(x.value)} · {x.reason} · {x.fromPeriod} → {x.toPeriod || '…'}
                </span>
                {can('fee.void') && x.status === 'open' && (
                  <Button size="xs" variant="ghost" onClick={() => setVoidDisc(x)}>
                    {t('Hủy')}
                  </Button>
                )}
              </div>
            ))}
          </div>
          {can('fee.collect') && (
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Select value={disc.kind} onChange={(e) => setDisc({ ...disc, kind: e.target.value as 'percent' | 'amount' })}>
                <option value="percent">{t('Theo %')}</option>
                <option value="amount">{t('Số tiền mỗi tháng')}</option>
              </Select>
              <Input inputMode="numeric" placeholder={t('Mức giảm')} value={moneyText(disc.value)} onChange={(e) => setDisc({ ...disc, value: parseMoney(e.target.value) })} />
              <Input className="col-span-2" placeholder={t('Lý do (con thứ hai, hộ nghèo…)')} value={disc.reason} onChange={(e) => setDisc({ ...disc, reason: e.target.value })} />
              <Field label={t('Từ kỳ')}>
                <Input type="month" value={disc.fromPeriod} onChange={(e) => setDisc({ ...disc, fromPeriod: e.target.value })} />
              </Field>
              <Field label={t('Đến kỳ')}>
                <Input type="month" value={disc.toPeriod} onChange={(e) => setDisc({ ...disc, toPeriod: e.target.value })} />
              </Field>
              <Button
                className="col-span-2"
                variant="outline"
                loading={busy}
                onClick={() => void run(() => api.post('/fees/discounts', { childId, ...disc }), t('Đã thêm miễn giảm')).then(reload)}
              >
                {t('Thêm miễn giảm')}
              </Button>
            </div>
          )}
        </Card>
        <Card title={t('Phụ phí đăng ký')}>
          <div className="space-y-1 text-sm">
            {d.services.map((s) => (
              <div key={s.id} className="flex items-center gap-2">
                <span className="flex-1">
                  {s.name} ({t(SERVICE_KIND_LABELS[s.kind])}) · {fmtVnd(s.amount)} · {s.fromPeriod} → {s.toPeriod || '…'}
                </span>
                {can('fee.collect') && (
                  <Button size="xs" variant="ghost" onClick={() => void run(() => api.del(`/fees/child-services/${s.id}`), t('Đã bỏ đăng ký')).then(reload)}>
                    {t('Bỏ')}
                  </Button>
                )}
              </div>
            ))}
            {d.services.length === 0 && <p className="text-slate-500">{t('Khoản áp cho mọi trẻ (đồ dùng…) tự lập theo tháng, không cần đăng ký.')}</p>}
          </div>
          {can('fee.collect') && (
            <div className="mt-3 flex flex-wrap gap-2">
              <Select className="flex-1" value={svc.serviceId} onChange={(e) => setSvc({ ...svc, serviceId: e.target.value })}>
                <option value="">{t('Chọn khoản (xe, ngoại khóa…)')}</option>
                {cat.services
                  .filter((s) => s.active && !s.applyAll)
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} · {fmtVnd(s.amount)}
                    </option>
                  ))}
              </Select>
              <Input type="month" className="w-40" value={svc.fromPeriod} onChange={(e) => setSvc({ ...svc, fromPeriod: e.target.value })} />
              <Button variant="outline" disabled={!svc.serviceId} loading={busy} onClick={() => void run(() => api.post(`/fees/children/${childId}/services`, svc), t('Đã đăng ký')).then(reload)}>
                {t('Đăng ký')}
              </Button>
            </div>
          )}
        </Card>
      </div>

      {receipt && (
        <ReceiptDialog
          childId={childId}
          balance={d.totals.balance}
          onClose={() => {
            setReceipt(false);
            reload();
          }}
        />
      )}
      {voidCharge && (
        <ReasonDialog
          danger
          busy={busy}
          title={t('Hủy khoản {k}', { k: t(CHARGE_KIND_LABELS[voidCharge.kind]) })}
          onClose={() => setVoidCharge(null)}
          onSubmit={(reason) => void run(() => api.post(`/fees/charges/${voidCharge.id}/void`, { reason }), t('Đã hủy')).then(() => (setVoidCharge(null), reload()))}
        />
      )}
      {voidPay && (
        <ReasonDialog
          danger
          busy={busy}
          title={t('Hủy phiếu {c}', { c: voidPay.code })}
          onClose={() => setVoidPay(null)}
          onSubmit={(reason) => void run(() => api.post(`/fees/payments/${voidPay.id}/void`, { reason }), t('Đã hủy')).then(() => (setVoidPay(null), reload()))}
        />
      )}
      {voidDisc && (
        <ReasonDialog
          danger
          busy={busy}
          title={t('Hủy miễn giảm')}
          onClose={() => setVoidDisc(null)}
          onSubmit={(reason) => void run(() => api.post(`/fees/discounts/${voidDisc.id}/void`, { reason }), t('Đã hủy')).then(() => (setVoidDisc(null), reload()))}
        />
      )}
      {adjust && (
        <ReasonDialog
          busy={busy}
          title={t('Khoản điều chỉnh')}
          onClose={() => setAdjust(false)}
          onSubmit={(reason) => void run(() => api.post('/fees/adjust', { childId, amount: adjAmount, reason }), t('Đã lập khoản điều chỉnh')).then(() => (setAdjust(false), reload()))}
        >
          <Field label={t('Số tiền (âm để giảm)')}>
            <Input inputMode="numeric" value={adjAmount || ''} onChange={(e) => setAdjAmount(Number(e.target.value.replace(/[^\d-]/g, '')) || 0)} />
          </Field>
        </ReasonDialog>
      )}
      {refund && (
        <ReasonDialog
          busy={busy}
          title={t('Hoàn tiền dư')}
          onClose={() => setRefund(false)}
          onSubmit={(reason) =>
            void run(() => api.post('/fees/refunds', { clientKey: newKey(), childId, amount: refAmount, method: refMethod, reason }), t('Đã lập phiếu hoàn')).then(() => (setRefund(false), reload()))
          }
        >
          <Field label={t('Số tiền')}>
            <Input inputMode="numeric" value={moneyText(refAmount)} onChange={(e) => setRefAmount(parseMoney(e.target.value))} />
          </Field>
          <Select value={refMethod} onChange={(e) => setRefMethod(e.target.value as PayMethod)}>
            {PAY_METHODS.map((m) => (
              <option key={m} value={m}>
                {t(PAY_METHOD_LABELS[m])}
              </option>
            ))}
          </Select>
        </ReasonDialog>
      )}
      <p className="text-xs text-slate-500">
        <Badge>{d.child.code}</Badge> {t('Công nợ = phải thu − đã thu + đã hoàn.')}
      </p>
    </div>
  );
}
