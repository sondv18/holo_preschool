// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from 'vitest';
import {
  ageMonths,
  allergyHits,
  countWords,
  lateFee,
  leaveOnTime,
  monthRange,
  nextPeriod,
  normalizeSearch,
  permissionsOf,
  prevPeriod,
  prorate,
  roleCan,
  schoolDaysBetween,
  translate,
  weekdayOf,
} from './index.ts';

describe('shared', () => {
  it('chuẩn hóa tìm kiếm và đếm chữ tiếng Việt', () => {
    expect(normalizeSearch('  Đường  Phố Hà Nội ')).toBe('duong pho ha noi');
    expect(countWords('Lớp Chồi hai')).toBe(3);
  });

  it('BR-30 quyền theo vai trò: kế toán, bếp không xem hồ sơ trẻ; giáo viên không sửa người đón', () => {
    expect(roleCan('owner', 'settings.manage')).toBe(true);
    expect(roleCan('manager', 'settings.manage')).toBe(false);
    expect(roleCan('cashier', 'child.view')).toBe(false);
    expect(roleCan('kitchen', 'child.view')).toBe(false);
    expect(roleCan('kitchen', 'meal.manage')).toBe(true);
    expect(roleCan('teacher', 'child.manage')).toBe(false);
    expect(roleCan('teacher', 'fee.view')).toBe(false);
    expect(permissionsOf('teacher')).toContain('attendance.mark');
  });

  it('ngày học trong tháng: đúng thứ học, bỏ ngày lễ', () => {
    // 2026-12-14 là thứ Hai
    expect(weekdayOf('2026-12-14')).toBe(1);
    const d = schoolDaysBetween('2026-12-14', '2026-12-20', { schoolDays: [1, 2, 3, 4, 5], holidays: ['2026-12-16'] });
    expect(d).toEqual(['2026-12-14', '2026-12-15', '2026-12-17', '2026-12-18']);
  });

  it('kỳ tháng, chia tỷ lệ, tuổi theo tháng', () => {
    expect(monthRange('2027-02')).toEqual(['2027-02-01', '2027-02-28']);
    expect(nextPeriod('2026-12')).toBe('2027-01');
    expect(prevPeriod('2027-01')).toBe('2026-12');
    expect(prorate(1_000_000, 1, 3)).toBe(333_333);
    expect(ageMonths('2022-06-20', '2026-12-16')).toBe(53);
  });

  it('BR-10 phí đón muộn theo khối phút, có ân hạn', () => {
    const p = { lateGraceMinutes: 10, lateBlockMinutes: 15, lateFeePerBlock: 20_000 };
    expect(lateFee(10, p)).toBe(0);
    expect(lateFee(11, p)).toBe(20_000);
    expect(lateFee(31, p)).toBe(60_000);
  });

  it('BR-13 báo nghỉ kịp giờ chốt suất ăn', () => {
    expect(leaveOnTime('2026-12-15', 1000, '2026-12-16', 510)).toBe(true);
    expect(leaveOnTime('2026-12-16', 500, '2026-12-16', 510)).toBe(true);
    expect(leaveOnTime('2026-12-16', 520, '2026-12-16', 510)).toBe(false);
  });

  it('BR-16 khớp dị ứng không phân biệt dấu, theo nhãn hoặc tên món', () => {
    expect(allergyHits(['Tôm', 'sữa bò'], { dish: 'Cháo tôm bí đỏ', allergens: [] })).toEqual(['Tôm']);
    expect(allergyHits(['sua bo'], { dish: 'Bánh flan', allergens: ['Sữa bò', 'trứng'] })).toEqual(['sua bo']);
    expect(allergyHits(['đậu phộng'], { dish: 'Canh rau ngót', allergens: [] })).toEqual([]);
  });

  it('dịch câu có tham số', () => {
    expect(translate('vi', 'Xin chào {name}', { name: 'An' })).toBe('Xin chào An');
  });
});
