// SPDX-License-Identifier: GPL-3.0-or-later
// Suất ăn trong ngày theo điểm danh, cảnh báo dị ứng cho bếp, thực đơn tuần.
import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { MEAL_SLOTS, MEAL_SLOT_LABELS, addDays, mondayOf, type MealDayDto, type MealSlot, type MenuItemDto } from '@preschool/shared';
import { api } from '../lib/api.ts';
import { t } from '../lib/i18n.ts';
import { fmtDate, todayIso } from '../lib/format.ts';
import { useApp } from '../lib/store.ts';
import { Badge, Button, Card, Empty, Input, Loading, PageHeader, Tabs } from '../components/ui.tsx';
import { useAct } from '../components/kids.tsx';

const WEEKDAYS = ['Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy', 'Chủ nhật'];

export default function Meals() {
  const [tab, setTab] = useState<'day' | 'menu'>('day');
  return (
    <div>
      <PageHeader title={t('Suất ăn')} subtitle={t('Số suất tính theo điểm danh và báo nghỉ trước giờ chốt.')} />
      <Tabs
        tour="meals-tabs"
        value={tab}
        onChange={setTab}
        items={[
          { id: 'day', label: t('Suất ăn trong ngày') },
          { id: 'menu', label: t('Thực đơn tuần') },
        ]}
      />
      {tab === 'day' ? <MealDay /> : <MenuWeek />}
    </div>
  );
}

function MealDay() {
  const [day, setDay] = useState(todayIso());
  const q = useQuery({ queryKey: ['meals', day], queryFn: () => api.get<MealDayDto>(`/meals?day=${day}`) });
  const d = q.data;
  return (
    <div className="space-y-4">
      <Input type="date" className="w-44!" value={day} onChange={(e) => setDay(e.target.value || todayIso())} />
      {!d ? (
        <Loading />
      ) : (
        <>
          <div className="grid gap-4 lg:grid-cols-3">
            <Card tour="meals-count" title={t('Tổng suất ăn')}>
              <div className="text-4xl font-bold tabular">{d.totalMeals}</div>
              <p className="mt-1 text-xs text-slate-500">{t('Gồm trẻ đã đến và trẻ chưa đến nhưng không báo nghỉ.')}</p>
            </Card>
            <Card title={t('Thực đơn')} className="lg:col-span-2">
              {d.menu.length === 0 ? (
                <p className="text-sm text-slate-500">{t('Chưa có thực đơn cho ngày này.')}</p>
              ) : (
                <div className="space-y-1 text-sm">
                  {MEAL_SLOTS.map((s) => {
                    const items = d.menu.filter((m) => m.slot === s);
                    return items.length ? (
                      <div key={s}>
                        <b>{t(MEAL_SLOT_LABELS[s])}:</b> {items.map((m) => m.dish + (m.allergens.length ? ` (${m.allergens.join(', ')})` : '')).join('; ')}
                      </div>
                    ) : null;
                  })}
                </div>
              )}
            </Card>
          </div>
          <Card title={t('Theo lớp')}>
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-slate-500">
                <tr>
                  <th className="py-1">{t('Lớp')}</th>
                  <th className="text-right">{t('Sĩ số')}</th>
                  <th className="text-right">{t('Có mặt')}</th>
                  <th className="text-right">{t('Chưa đến')}</th>
                  <th className="text-right">{t('Nghỉ có báo')}</th>
                  <th className="text-right">{t('Nghỉ không báo')}</th>
                  <th className="text-right">{t('Suất ăn')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {d.classes.map((c) => (
                  <tr key={c.classId}>
                    <td className="py-1.5 font-medium">{c.name}</td>
                    <td className="text-right tabular">{c.enrolled}</td>
                    <td className="text-right tabular">{c.present}</td>
                    <td className="text-right tabular">{c.pending}</td>
                    <td className="text-right tabular">{c.notice}</td>
                    <td className="text-right tabular">{c.absent}</td>
                    <td className="text-right font-bold tabular">{c.meals}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
          <Card tour="meals-allergy" title={t('Cảnh báo dị ứng')}>
            {d.warnings.length === 0 ? (
              <p className="text-sm text-slate-500">{t('Không có trẻ ăn hôm nay có ghi dị ứng.')}</p>
            ) : (
              <div className="divide-y divide-slate-100 text-sm">
                {d.warnings.map((w) => (
                  <div key={w.childId} className="py-2">
                    <div className="font-semibold">
                      {w.childName} <span className="font-normal text-slate-500">· {w.className}</span>{' '}
                      {w.dishes.length > 0 ? <Badge color="red">{t('Trùng món')}</Badge> : <Badge color="amber">{t('Lưu ý')}</Badge>}
                    </div>
                    {w.dishes.map((x, i) => (
                      <div key={i} className="text-red-700">
                        {t(MEAL_SLOT_LABELS[x.slot])}: {x.dish} · {t('chứa {a}', { a: x.allergen })}
                      </div>
                    ))}
                    <div className="text-slate-600">
                      {t('Dị ứng')}: {w.allergies.join(', ')} {w.allergyNote && `· ${w.allergyNote}`}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
}

type Draft = Record<string, { dish: string; allergens: string }>;
const key = (day: string, slot: MealSlot) => `${day}|${slot}`;

function MenuWeek() {
  const can = useApp((s) => s.can);
  const { busy, run } = useAct();
  const [from, setFrom] = useState(mondayOf(todayIso()));
  const q = useQuery({ queryKey: ['menu', from], queryFn: () => api.get<MenuItemDto[]>(`/menu?from=${from}`) });
  const [draft, setDraft] = useState<Draft | null>(null);
  useEffect(() => {
    if (!q.data) return;
    const d: Draft = {};
    for (const m of q.data) {
      const k = key(m.day, m.slot);
      d[k] = d[k] ? { dish: `${d[k].dish}; ${m.dish}`, allergens: [d[k].allergens, m.allergens.join(', ')].filter(Boolean).join(', ') } : { dish: m.dish, allergens: m.allergens.join(', ') };
    }
    setDraft(d);
  }, [q.data]);
  const days = Array.from({ length: 7 }, (_, i) => addDays(from, i));
  const edit = can('meal.manage');
  const save = () => {
    const items = Object.entries(draft ?? {})
      .filter(([, v]) => v.dish.trim())
      .map(([k, v]) => {
        const [day, slot] = k.split('|') as [string, MealSlot];
        return {
          day,
          slot,
          dish: v.dish.trim(),
          allergens: v.allergens
            .split(/[,;]/)
            .map((s) => s.trim())
            .filter(Boolean),
        };
      });
    void run(() => api.put('/menu', { from, items }), t('Đã lưu thực đơn tuần'));
  };
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" onClick={() => setFrom(addDays(from, -7))}>
          ←
        </Button>
        <span className="font-semibold">
          {fmtDate(from)} – {fmtDate(addDays(from, 6))}
        </span>
        <Button variant="outline" onClick={() => setFrom(addDays(from, 7))}>
          →
        </Button>
        {edit && (
          <Button className="ml-auto" loading={busy} onClick={save}>
            {t('Lưu thực đơn')}
          </Button>
        )}
      </div>
      {!draft ? (
        <Loading />
      ) : (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead className="text-left text-xs text-slate-500">
                <tr>
                  <th className="w-28 py-1">{t('Ngày')}</th>
                  {MEAL_SLOTS.map((s) => (
                    <th key={s}>{t(MEAL_SLOT_LABELS[s])}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 align-top">
                {days.map((day, i) => (
                  <tr key={day}>
                    <td className="py-2">
                      <div className="font-semibold">{t(WEEKDAYS[i]!)}</div>
                      <div className="text-xs text-slate-500">{fmtDate(day)}</div>
                    </td>
                    {MEAL_SLOTS.map((s) => {
                      const v = draft[key(day, s)] ?? { dish: '', allergens: '' };
                      const upd = (p: Partial<typeof v>) => setDraft({ ...draft, [key(day, s)]: { ...v, ...p } });
                      return (
                        <td key={s} className="space-y-1 py-2 pr-2">
                          {edit ? (
                            <>
                              <Input placeholder={t('Món ăn')} value={v.dish} onChange={(e) => upd({ dish: e.target.value })} />
                              <Input placeholder={t('Chất gây dị ứng (sữa, tôm…)')} className="text-xs" value={v.allergens} onChange={(e) => upd({ allergens: e.target.value })} />
                            </>
                          ) : (
                            <>
                              <div>{v.dish || '—'}</div>
                              {v.allergens && <div className="text-xs text-red-700">{v.allergens}</div>}
                            </>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {q.data?.length === 0 && !edit && <Empty title={t('Chưa có thực đơn tuần này')} />}
          <p className="mt-2 text-xs text-slate-500">{t('Ghi chất gây dị ứng để máy đối chiếu với hồ sơ trẻ và cảnh báo cho bếp, giáo viên.')}</p>
        </Card>
      )}
    </div>
  );
}
