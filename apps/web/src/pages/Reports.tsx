// SPDX-License-Identifier: GPL-3.0-or-later
// Báo cáo theo kỳ: sĩ số, chuyên cần, suất ăn, đón muộn, học phí, công nợ, thu chi (BR-33, docs/02-dac-ta.md).
// Hiện ngay trên màn Tổng quan (Dashboard) cho người có quyền xem báo cáo.
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, Printer } from 'lucide-react';
import { AGE_GROUP_LABELS, CHARGE_KIND_LABELS, PAY_METHOD_LABELS, PAY_METHODS, type AgeGroup, type ChargeKind, type ReportDto } from '@preschool/shared';
import { api, download, errMsg } from '../lib/api.ts';
import { t, viDates } from '../lib/i18n.ts';
import { fmtDate, fmtNum, fmtVnd } from '../lib/format.ts';
import { toast } from '../lib/store.ts';
import { PeriodPicker, presets, type Period } from '../components/PeriodPicker.tsx';
import { Button, Card, Loading, cx } from '../components/ui.tsx';

/** Khối báo cáo: chọn kỳ (mặc định hôm nay), In, Excel và các bảng số liệu. */
export function ReportSection() {
  const [p, setP] = useState<Period>(() => presets()[2]!.p);
  const q = useQuery({ queryKey: ['report', p.from, p.to], queryFn: () => api.get<ReportDto>(`/reports?from=${p.from}&to=${p.to}`) });
  const r = q.data;
  return (
    <div>
      <div data-tour={q.data ? 'reports-filter' : undefined} className="mb-4 flex flex-wrap items-center justify-between gap-2 print:hidden">
        <PeriodPicker value={p} onChange={setP} />
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => window.print()}>
            <Printer size={16} /> {t('In')}
          </Button>
          <Button data-tour="reports-export" variant="outline" onClick={() => void download(`/reports/export?from=${p.from}&to=${p.to}`, 'bao-cao.xlsx').catch((e) => toast(errMsg(e), 'error'))}>
            <Download size={16} /> {t('Excel')}
          </Button>
        </div>
      </div>
      <div className="mb-3 hidden text-sm print:block">
        {fmtDate(p.from)} → {fmtDate(p.to)}
      </div>
      {!r ? (
        <Loading />
      ) : (
        <div className="space-y-4">
          <div data-tour="reports-stats" className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Tile label={t('Đã thu')} value={fmtVnd(r.collected - r.refunded)} sub={r.refunded ? t('đã trừ hoàn {n}', { n: fmtVnd(r.refunded) }) : undefined} strong />
            <Tile label={t('Trẻ đang học')} value={fmtNum(r.enrolled)} sub={t('{n} trẻ mới, {m} bảo lưu', { n: r.newChildren, m: r.reserved })} />
            <Tile label={t('Chuyên cần')} value={`${r.attendance.rate}%`} sub={t('{n} lượt có mặt / {m} ngày trẻ', { n: r.attendance.present, m: r.attendance.childDays })} />
            <Tile label={t('Công nợ hiện tại')} value={fmtVnd(r.debtTotal)} sub={t('{n} trẻ còn nợ', { n: r.debtChildren })} tone={r.debtTotal > 0 ? 'red' : undefined} />
          </div>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Tile label={t('Phải thu thuần')} value={fmtVnd(r.charged)} sub={r.discount ? t('đã trừ miễn giảm {n}', { n: fmtVnd(r.discount) }) : undefined} />
            <Tile label={t('Suất ăn')} value={fmtNum(r.meals.served)} sub={t('{n} ngày hoàn tiền ăn', { n: r.meals.refundedDays })} />
            <Tile label={t('Đón muộn')} value={fmtNum(r.late.count)} sub={r.late.amount ? fmtVnd(r.late.amount) : undefined} />
            <Tile label={t('Chuyển lớp / thôi học')} value={`${fmtNum(r.transfers)} / ${fmtNum(r.withdrawals)}`} />
          </div>

          <Card title={t('Thực thu theo ngày')}>
            <DayBars data={r.byDay} from={r.from} to={r.to} />
          </Card>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card title={t('Sĩ số và chuyên cần theo lớp')}>
              {!r.classes.length ? (
                <p className="text-sm text-slate-500">{t('Không có số liệu.')}</p>
              ) : (
                <table className="w-full text-sm tabular">
                  <thead className="text-right text-xs text-slate-500">
                    <tr>
                      <th className="py-1 pr-3 text-left">{t('Lớp')}</th>
                      <th className="pr-3">{t('Sĩ số')}</th>
                      <th className="pr-3">{t('Khối')}</th>
                      <th className="pr-3">{t('Ngày trẻ')}</th>
                      <th>{t('Chuyên cần')}</th>
                    </tr>
                  </thead>
                  <tbody className="text-right">
                    {r.classes.map((c) => (
                      <tr key={c.classId} className="border-t border-slate-100">
                        <td className="py-1.5 pr-3 text-left">
                          <span className="font-semibold">{c.code}</span> <span className="text-slate-500">{c.name}</span>
                        </td>
                        <td className={cx('pr-3', c.enrolled >= c.capacity && 'text-amber-700')}>
                          {c.enrolled}/{c.capacity}
                        </td>
                        <td className="pr-3">{t(AGE_GROUP_LABELS[c.ageGroup as AgeGroup] ?? c.ageGroup)}</td>
                        <td className="pr-3">{c.childDays}</td>
                        <td>{c.attendanceRate}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </Card>
            <Card title={t('Suất ăn và chi phí thực phẩm')}>
              <dl className="space-y-1.5 text-sm">
                <Line label={t('Suất ăn đã phục vụ')} value={fmtNum(r.meals.served)} />
                <Line label={t('Tiền ăn phải thu')} value={fmtVnd(r.meals.mealRevenue)} muted />
                <Line label={t('Chi thực phẩm (sổ thu chi)')} value={fmtVnd(r.meals.foodCost)} muted />
                <Line label={t('Chi phí mỗi suất')} value={fmtVnd(r.meals.costPerMeal)} strong />
                <Line label={t('Nghỉ có báo / không báo')} value={`${fmtNum(r.attendance.notice)} / ${fmtNum(r.attendance.absent)}`} muted />
              </dl>
            </Card>
            <Card title={t('Phải thu theo khoản')}>
              <Bars rows={r.byKind.map((c) => ({ label: t(CHARGE_KIND_LABELS[c.kind as ChargeKind] ?? c.kind), value: c.amount }))} empty={t('Không có số liệu.')} />
            </Card>
            <Card title={t('Thực thu và thu chi')}>
              <dl className="space-y-1.5 text-sm">
                {PAY_METHODS.map((m) => (
                  <Line key={m} label={t(PAY_METHOD_LABELS[m])} value={fmtVnd(r.byMethod[m])} muted />
                ))}
                <Line label={t('Thu khác')} value={`+${fmtVnd(r.cashIn)}`} />
                {r.cash
                  .filter((c) => c.kind === 'out')
                  .map((c) => (
                    <Line key={'o' + c.category} label={`− ${c.category}`} value={`−${fmtVnd(c.amount)}`} muted />
                  ))}
                <div className="border-t border-slate-200 pt-1.5">
                  <Line label={t('Thực thu − chi')} value={fmtVnd(r.collected - r.refunded + r.cashIn - r.cashOut)} strong />
                </div>
              </dl>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}

function Tile({ label, value, sub, strong, tone }: { label: string; value: string; sub?: string; strong?: boolean; tone?: 'red' }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
      <div className="text-xs text-slate-500">{label}</div>
      <div className={cx('mt-0.5 font-bold tabular', strong ? 'text-2xl text-brand-700' : 'text-xl text-slate-900', tone === 'red' && 'text-red-600')}>{value}</div>
      {sub && <div className="text-xs text-slate-500">{sub}</div>}
    </div>
  );
}

function Line({ label, value, strong, muted }: { label: string; value: string; strong?: boolean; muted?: boolean }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className={muted ? 'text-slate-500' : 'text-slate-700'}>{label}</dt>
      <dd className={strong ? 'text-base font-bold' : 'font-semibold'}>{value}</dd>
    </div>
  );
}

/** Thanh ngang so sánh (một chuỗi, một màu): nhãn và số liệu bằng chữ thường, thanh chỉ thể hiện độ lớn. */
function Bars({ rows, empty }: { rows: { label: string; value: number; note?: string }[]; empty: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  if (!rows.length || rows.every((r) => !r.value)) return <p className="text-sm text-slate-500">{empty || t('Không có số liệu.')}</p>;
  return (
    <ul className="space-y-2 text-sm">
      {rows.map((r) => (
        <li key={r.label} title={`${r.label}: ${fmtVnd(r.value)}`}>
          <div className="mb-0.5 flex justify-between gap-2">
            <span className="truncate">
              {r.label} {r.note && <span className="text-slate-400">{r.note}</span>}
            </span>
            <span className="font-semibold tabular">{fmtVnd(r.value)}</span>
          </div>
          <div className="h-2 rounded-r bg-slate-100">
            <div className="h-2 rounded-r bg-brand-500" style={{ width: `${(r.value / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Cột doanh thu theo ngày, có chú thích khi rê chuột. */
function DayBars({ data: raw, from, to }: { data: ReportDto['byDay']; from: string; to: string }) {
  const [hover, setHover] = useState<number | null>(null);
  if (!raw.length) return <p className="text-sm text-slate-500">{t('Không có phiếu thu trong kỳ.')}</p>;
  // Đủ mọi ngày trong kỳ (ngày không có phiếu = 0) để thấy nhịp theo ngày; kỳ quá dài thì chỉ vẽ ngày có số liệu
  const days: string[] = [];
  for (let d = new Date(`${from}T00:00:00Z`); days.length <= 92 && d <= new Date(`${to}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + 1)) days.push(d.toISOString().slice(0, 10));
  const byDay = new Map(raw.map((d) => [d.day, d]));
  const data = days.length <= 92 ? days.map((day) => byDay.get(day) ?? { day, collected: 0, refunded: 0 }) : raw;
  const max = Math.max(1, ...data.map((d) => d.collected));
  const h = hover !== null ? data[hover]! : null;
  return (
    <div>
      <div className="mb-2 h-5 text-sm text-slate-600">{h ? `${viDates(h.day)} · ${fmtVnd(h.collected)}${h.refunded ? ` · ${t('hoàn')} ${fmtVnd(h.refunded)}` : ''}` : t('Rê chuột vào cột để xem số liệu')}</div>
      <div className="flex h-40 items-end gap-[2px] border-b border-slate-200" onMouseLeave={() => setHover(null)}>
        {data.map((d, i) => (
          <div key={d.day} className="flex h-full min-w-0 flex-1 cursor-default items-end" onMouseEnter={() => setHover(i)}>
            {d.collected > 0 && <div className={cx('mx-auto w-full max-w-10 rounded-t', hover === i ? 'bg-brand-700' : 'bg-brand-500')} style={{ height: `${Math.max(2, (d.collected / max) * 100)}%` }} />}
          </div>
        ))}
      </div>
      <div className="mt-1 flex justify-between text-xs text-slate-400">
        <span>{viDates(data[0]!.day)}</span>
        {data.length > 1 && <span>{viDates(data[data.length - 1]!.day)}</span>}
      </div>
    </div>
  );
}
