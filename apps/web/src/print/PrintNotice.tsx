// SPDX-License-Identifier: GPL-3.0-or-later
// Phiếu báo phí tháng gửi phụ huynh (khổ A5), có mã VietQR chuyển khoản đúng số tiền.
import { useEffect } from 'react';
import { useParams, useSearchParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { CHARGE_KIND_LABELS, type FeeNoticeDto } from '@preschool/shared';
import { api } from '../lib/api.ts';
import { autoPrint } from '../lib/print.ts';
import { t } from '../lib/i18n.ts';
import { fmtNum } from '../lib/format.ts';
import { QrImage } from '../components/QrImage.tsx';

/** Khoản tính theo ngày (tiền ăn, hoàn tiền ăn): hiện số ngày × đơn giá; khoản khác chỉ hiện thành tiền. */
const perDay = (k: string) => k === 'meal' || k === 'meal_refund';

export default function PrintNotice() {
  const { id } = useParams();
  const [sp] = useSearchParams();
  const period = sp.get('period') ?? new Date().toISOString().slice(0, 7);
  const q = useQuery({ queryKey: ['notice', id, period], queryFn: () => api.get<FeeNoticeDto>(`/fees/notice/${id}?period=${period}`) });
  useEffect(() => {
    if (q.data) autoPrint();
  }, [q.data]);
  if (!q.data) return null;
  const d = q.data;
  const [y, m] = period.split('-');
  return (
    <div className="notice">
      <style>{`
        @page { size: A5; margin: 10mm; }
        html, body, #root { height: auto; background: #fff; }
        .notice { max-width: 140mm; margin: 0 auto; font-family: Arial, 'Segoe UI', sans-serif; font-size: 12px; color: #000; line-height: 1.4; }
        .notice table { width: 100%; border-collapse: collapse; margin: 6px 0; }
        .notice td, .notice th { border-bottom: 1px solid #999; padding: 3px 2px; text-align: left; vertical-align: top; }
        .notice .r { text-align: right; white-space: nowrap; }
        .notice .b { font-weight: bold; }
        @media screen { body { background: #e2e8f0; } .notice { background: #fff; margin: 16px auto; padding: 10mm; box-shadow: 0 1px 4px rgba(0,0,0,.2); } }
      `}</style>
      <div style={{ textAlign: 'center' }}>
        <div className="b" style={{ fontSize: 15 }}>
          {d.schoolName}
        </div>
        {d.schoolAddress && <div>{d.schoolAddress}</div>}
        {d.schoolPhone && <div>{t('ĐT: {phone}', { phone: d.schoolPhone })}</div>}
        <div className="b" style={{ fontSize: 16, marginTop: 8 }}>
          {t('PHIẾU BÁO PHÍ THÁNG {m}/{y}', { m: m ?? '', y: y ?? '' })}
        </div>
      </div>
      <div style={{ marginTop: 8 }}>
        {t('Trẻ')}: <b>{d.child.name}</b> ({d.child.code}) · {t('Lớp')}: {d.child.className ?? '—'}
      </div>
      <div>
        {t('Phụ huynh')}: {d.child.parentName} {d.child.parentPhone}
      </div>
      <table>
        <thead>
          <tr>
            <th>{t('Khoản')}</th>
            <th className="r">{t('SL')}</th>
            <th className="r">{t('Đơn giá')}</th>
            <th className="r">{t('Thành tiền')}</th>
          </tr>
        </thead>
        <tbody>
          {d.lines.map((l) => (
            <tr key={l.id}>
              <td>
                {t(CHARGE_KIND_LABELS[l.kind])}
                {l.note && <div style={{ fontSize: 10 }}>{l.note}</div>}
                {l.discount > 0 && <div style={{ fontSize: 10 }}>{t('Miễn giảm {a} đ ({r})', { a: fmtNum(l.discount), r: l.discountReason })}</div>}
              </td>
              <td className="r">{perDay(l.kind) && l.qty ? l.qty : ''}</td>
              <td className="r">{perDay(l.kind) && l.unitPrice ? fmtNum(l.unitPrice) : ''}</td>
              <td className="r">{fmtNum(l.net)}</td>
            </tr>
          ))}
          <tr>
            <td colSpan={3} className="b">
              {t('Cộng tháng này')}
            </td>
            <td className="r b">{fmtNum(d.periodTotal)}</td>
          </tr>
          <tr>
            <td colSpan={3}>{d.previousBalance >= 0 ? t('Nợ kỳ trước') : t('Tiền thừa kỳ trước')}</td>
            <td className="r">{fmtNum(d.previousBalance)}</td>
          </tr>
          <tr>
            <td colSpan={3} className="b" style={{ fontSize: 14 }}>
              {t('SỐ TIỀN CẦN NỘP')}
            </td>
            <td className="r b" style={{ fontSize: 14 }}>
              {fmtNum(d.totalDue)} đ
            </td>
          </tr>
        </tbody>
      </table>
      {d.qrPayload && d.totalDue > 0 && (
        <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginTop: 8 }}>
          <QrImage text={d.qrPayload} size={130} />
          <div>
            <div>{t('Chuyển khoản: quét mã bằng ứng dụng ngân hàng')}</div>
            <div>
              {t('Số tài khoản')}: <b>{d.bankAccountNo}</b>
            </div>
            <div>{d.bankAccountName}</div>
            <div>
              {t('Nội dung')}: <b>{d.transferContent}</b>
            </div>
          </div>
        </div>
      )}
      <p style={{ fontSize: 10, marginTop: 8 }}>{t('Tiền ăn những ngày trẻ nghỉ có báo trước giờ chốt suất ăn sẽ được trừ vào phiếu tháng sau. Thắc mắc xin liên hệ văn phòng nhà trường.')}</p>
    </div>
  );
}
