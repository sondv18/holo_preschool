// SPDX-License-Identifier: GPL-3.0-or-later
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { Baby, ClipboardCheck, ReceiptText, Soup } from 'lucide-react';
import { ROLE_LABELS, type ShopDto } from '@preschool/shared';
import { api } from '../lib/api.ts';
import { t } from '../lib/i18n.ts';
import { useApp } from '../lib/store.ts';
import { fmtVnd } from '../lib/format.ts';
import { Card, PageHeader } from '../components/ui.tsx';
import { ReportSection } from './Reports.tsx';
import { OnboardingChecklist } from '../onboarding/index.ts';

export default function Dashboard() {
  const me = useApp((s) => s.me)!;
  const can = useApp((s) => s.can);
  // Người xem được báo cáo: Tổng quan gồm luôn báo cáo (lối tắt thu gọn); người khác thấy hướng dẫn dùng
  const report = can('report.view');
  const shop = useQuery({ queryKey: ['shop'], queryFn: () => api.get<ShopDto>('/shop') });
  const links = [
    can('attendance.mark') && { to: '/attendance', icon: <ClipboardCheck size={22} />, title: t('Điểm danh'), text: t('Đón trẻ vào lớp, báo nghỉ, giao trẻ cho người được ủy quyền') },
    can('child.view') && { to: '/children', icon: <Baby size={22} />, title: t('Trẻ'), text: t('Hồ sơ, phụ huynh, người đón, sức khỏe') },
    can('meal.view') && { to: '/meals', icon: <Soup size={22} />, title: t('Suất ăn'), text: t('Số suất ăn, thực đơn tuần, cảnh báo dị ứng') },
    can('fee.view') && { to: '/fees', icon: <ReceiptText size={22} />, title: t('Học phí'), text: t('Phí tháng, công nợ, phiếu thu, phiếu báo phí') },
  ].filter(Boolean) as { to: string; icon: React.ReactNode; title: string; text: string }[];
  return (
    <div className="space-y-4">
      <PageHeader title={shop.data?.name ?? 'HOLO Preschool'} subtitle={`${me.fullName} · ${t(ROLE_LABELS[me.role])}`} />
      <OnboardingChecklist />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 print:hidden">
        {links.map((l) => (
          <Link
            key={l.to}
            to={l.to}
            className={
              report
                ? 'flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 hover:border-brand-300 hover:shadow-sm'
                : 'rounded-xl border border-slate-200 bg-white p-4 hover:border-brand-300 hover:shadow-sm'
            }
          >
            <div className="text-brand-600">{l.icon}</div>
            <div className={report ? 'font-semibold' : 'mt-2 font-semibold'}>{l.title}</div>
            {!report && <div className="text-sm text-slate-500">{l.text}</div>}
          </Link>
        ))}
      </div>
      <Overview />
      {report ? (
        <ReportSection />
      ) : (
        <Card title={t('Cách dùng HOLO Preschool')}>
          <ol className="list-decimal space-y-1 pl-5 text-sm text-slate-600">
            <li>{t('Sáng: mở Điểm danh, bấm Đến lớp khi phụ huynh đưa trẻ tới; trẻ nghỉ thì bấm Báo nghỉ.')}</li>
            <li>{t('Trong ngày: ghi nhận xét sổ liên lạc, cân đo, sự cố nếu có.')}</li>
            <li>{t('Chiều: bấm Giao trẻ, chỉ chọn người có ảnh trong danh sách ủy quyền và đối chiếu mặt trước khi giao.')}</li>
          </ol>
        </Card>
      )}
    </div>
  );
}

interface OverviewDto {
  day: string;
  meals: { totalMeals: number; warnings: { childId: string; childName: string; className: string; dishes: unknown[] }[]; classes: { present: number; enrolled: number; notice: number }[] } | null;
  debt: { total: number; children: number } | null;
  incidents: number | null;
  late: { name: string; minutes: number; by: string }[] | null;
}

/** Hôm nay: sĩ số có mặt, suất ăn, cảnh báo dị ứng, đón muộn, sự cố, công nợ. */
function Overview() {
  const q = useQuery({ queryKey: ['overview'], queryFn: () => api.get<OverviewDto>('/overview') });
  const d = q.data;
  if (!d) return null;
  const present = d.meals?.classes.reduce((a, c) => a + c.present, 0) ?? null;
  const enrolled = d.meals?.classes.reduce((a, c) => a + c.enrolled, 0) ?? null;
  const notice = d.meals?.classes.reduce((a, c) => a + c.notice, 0) ?? null;
  const hit = d.meals?.warnings.filter((w) => w.dishes.length > 0) ?? [];
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {present !== null && (
        <Card>
          <div className="text-xs text-slate-500">{t('Có mặt hôm nay')}</div>
          <div className="text-2xl font-bold tabular">
            {present}/{enrolled}
          </div>
          <div className="text-xs text-slate-500">{t('{n} trẻ nghỉ có báo', { n: notice ?? 0 })}</div>
        </Card>
      )}
      {d.meals && (
        <Card>
          <div className="text-xs text-slate-500">{t('Suất ăn hôm nay')}</div>
          <div className="text-2xl font-bold tabular">{d.meals.totalMeals}</div>
          <div className={hit.length ? 'text-xs font-semibold text-red-700' : 'text-xs text-slate-500'}>{t('{n} trẻ trùng món dị ứng', { n: hit.length })}</div>
        </Card>
      )}
      {d.late && (
        <Card>
          <div className="text-xs text-slate-500">{t('Đón muộn hôm nay')}</div>
          <div className="text-2xl font-bold tabular">{d.late.length}</div>
          <div className="truncate text-xs text-slate-500">{d.late.map((l) => `${l.name} (${l.minutes}')`).join(', ')}</div>
        </Card>
      )}
      {d.debt && (
        <Card>
          <div className="text-xs text-slate-500">{t('Công nợ học phí')}</div>
          <div className="text-2xl font-bold tabular">{fmtVnd(d.debt.total)}</div>
          <div className="text-xs text-slate-500">{t('{n} trẻ còn nợ', { n: d.debt.children })}</div>
        </Card>
      )}
      {d.incidents !== null && d.incidents > 0 && (
        <Card>
          <div className="text-xs text-slate-500">{t('Sự cố hôm nay')}</div>
          <div className="text-2xl font-bold text-red-700 tabular">{d.incidents}</div>
        </Card>
      )}
    </div>
  );
}
