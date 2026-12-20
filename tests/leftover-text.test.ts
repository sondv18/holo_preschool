// SPDX-License-Identifier: GPL-3.0-or-later
// Chữ sót từ khuôn HOLO Center (trung tâm đào tạo: học viên, khóa học, buổi học, tiền công) không được còn trong
// bản dịch, tên file tải về và tài liệu của trường mầm non.
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (p: string) => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const FILES = ['packages/shared/src/i18n/en.ts', 'apps/server/src/http/routes.ts', 'apps/web/src/pages/Payroll.tsx', 'docs/onboarding.md', 'packages/shared/src/finance.ts', 'apps/server/src/app/cash.ts'];
const BAD = [/học viên/i, /khóa học/i, /buổi học/i, /buổi dạy/i, /tiền công/i, /tien-cong/, /\bstudents?\b/i, /studentName/, /\{n\} sessions/, /\bcourses?\b/i, /reschedul/i];

describe('Không còn chữ của khuôn trung tâm đào tạo', () => {
  for (const f of FILES)
    it(f, () => {
      const s = read(f);
      expect(BAD.filter((r) => r.test(s)).map(String)).toEqual([]);
    });
});
