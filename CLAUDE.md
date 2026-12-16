# HOLO Preschool — ghi chú cho Claude

- Phần mềm quản lý **trường mầm non**; là **khuôn nhóm trông giữ trẻ** (HOLO Daycare sao chép từ đây). Nghiệp vụ và
  mã quy tắc `BR-xx` ở `docs/02-dac-ta.md`; test đặt tên theo mã (`tests/preschool.test.ts`).
- 4 khối lõi: **lớp theo độ tuổi** (`classes`, `class_members`, `child_pauses` — `app/classes.ts`, `app/children.ts`),
  **hồ sơ trẻ + người đón** (`children`, `guardians` — `app/children.ts`), **điểm danh / giao trẻ / báo nghỉ / suất ăn**
  (`attendance`, `leaves`, `menu_items` — `app/attendance.ts`, `app/meals.ts`), **phí tháng** (`fee_charges` phải thu,
  `fee_payments` thu / hoàn; công nợ = phải thu − thu + hoàn — `app/fees.ts`).
- **Dữ liệu trẻ em là dữ liệu nhạy cảm**: mọi API kiểm quyền ở máy chủ; kế toán, bếp không xem hồ sơ trẻ; giáo viên
  chỉ lớp mình (`classScope` trong `app/scope.ts`); mở hồ sơ ghi `child.view`; giao trẻ sai người ghi `pickup.denied`.
  Ảnh trẻ / người đón là data URL ≤ 420 KB, chỉ trả khi mở hồ sơ hoặc khi giao trẻ.
- Ngày lưu `YYYY-MM-DD` theo múi giờ của trường; giờ chốt `HH:MM`; mốc thời gian khác lưu ms UTC. Tiền số nguyên đồng.
- Dựng từ khuôn HOLO Center (`D:/ai_code/holo_center`). Monorepo pnpm: `apps/server` (Fastify 5 + node:sqlite),
  `apps/web` (React 19 + Vite + Tailwind 4), `packages/shared` (`@preschool/shared`, nghiệp vụ ở `preschool.ts`).
- Tên kỹ thuật `PreschoolHoloAI`; tiền tố biến `PS_`; cổng 48190; localStorage `ps.`; cookie `pssid`;
  repo `sondv18/holo_preschool`.
- Node 26 portable trên máy dev: `export PATH="/d/ai_code/pos_local/.tools/node:$PATH"` (dùng `pnpm exec`, không `npx`).
- Trước khi commit: `pnpm typecheck && pnpm lint && pnpm test && pnpm build`.
- Giao diện tiếng Việt qua `t()`; câu mới phải có bản tiếng Anh: `node scripts/i18n.mjs missing thieu.json` rồi
  `node scripts/i18n.mjs merge thieu.json "Nhóm"`. Thông báo lỗi máy chủ dịch qua `tMsg` (mẫu `{x}`). Không bọc tiếng
  Việt trong dấu nháy kép trang trí; không font-weight 800 (dùng 700).
- Mọi route API trong `apps/server/src/http/routes.ts`; kiểm quyền `requirePerm` (`app/perm.ts`) theo
  `packages/shared/src/roles.ts`; phạm vi cơ sở qua `app/scope.ts`. Thông báo đổi dữ liệu: `ctx.notify(kind)` →
  `apps/web/src/lib/live.ts`.
- Migration chỉ thêm mới. Máy chủ đọc `index.html` một lần lúc khởi động.
- Giấy phép & miễn trừ bắt buộc (MIEN-TRU-TRACH-NHIEM / DIEU-KHOAN-BO-SUNG / SECURITY + ô đồng ý ở Thiết lập
  lần đầu). Không nhúng khóa / mật khẩu mặc định vào mã.
- Dữ liệu mẫu để thử: `node scripts/seed-demo.mjs <địa-chỉ>` (tạo qua API; mật khẩu ngẫu nhiên ghi vào
  `.devdata/tai-khoan-mau.txt`, không in ra màn hình).
