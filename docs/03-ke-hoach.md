# 03 · Kế hoạch xây dựng — HOLO Preschool

Nguyên tắc:
- **Dựng từ khuôn HOLO Center** (`D:/ai_code/holo_center`, chỉ đọc): giữ đăng nhập, phân quyền, i18n, sáng / tối &
  màu, launcher Windows, bộ cài, Docker, CI, nhân sự, lương cứng, thưởng / phạt / tạm ứng, chốt kỳ, thu chi, kiểm két,
  phiếu thu, VietQR, công nợ, nhật ký; bỏ khóa học, buổi học, ghi danh, học bù, tiền dạy theo buổi; thêm lớp theo
  độ tuổi, hồ sơ trẻ + người đón, điểm danh theo ngày, đón trả, suất ăn, phí tháng.
- Quy tắc nghiệp vụ theo mã `BR-xx` trong `02-dac-ta.md`; test đặt tên theo mã.
- Giấy phép & miễn trừ bắt buộc: `MIEN-TRU-TRACH-NHIEM.md`, `DIEU-KHOAN-BO-SUNG.md`, `SECURITY.md`, ô đồng ý ở
  Thiết lập lần đầu.

## Tên

| | Giá trị |
|---|---|
| Tên hiển thị | HOLO Preschool |
| Tên kỹ thuật (exe, thư mục dữ liệu, registry, mutex) | `PreschoolHoloAI` |
| Repo | `sondv18/holo_preschool` (thư mục máy `D:/ai_code/holo_preschool`) — chưa tạo |
| Thư mục dữ liệu Windows | `%LOCALAPPDATA%\PreschoolHoloAI\data`, file `preschool.db` |
| Tiền tố biến môi trường | `PS_` (`PS_DATA_DIR`, `PS_WEB_DIR`, `PS_PORT`, `PS_MODE`, `PS_ALLOW_LAN`, `PS_PUBLIC_HOSTS`…) |
| Khóa localStorage | `ps.` (`ps.lang`, `ps.mode`, `ps.accent`, `ps.menu`, `ps.nav`) |
| Cookie phiên | `pssid` |
| Gói | `@preschool/shared`, `@preschool/web`, `@preschool/server` |
| Cổng mặc định | 48190 |
| Ảnh Docker | `ghcr.io/sondv18/holo_preschool` |

> Đã phát hành thì **không đổi tên kỹ thuật**. Chỉ đổi tên hiển thị.

## Giai đoạn 0 — Dựng khung ✅
- Sao chép holo_center → đổi tên theo bảng; bỏ khóa học, lịch học, ghi danh, học bù, kết quả kiểm tra, tiền dạy.
- Menu: Tổng quan, Điểm danh, Lớp học, Trẻ, Suất ăn, Học phí, Danh mục (năm học, phụ phí, phòng, cơ sở), Nhân sự,
  Thu chi, Tiền lương, Nhật ký, Cài đặt.
- Vai trò owner / manager / office / cashier / teacher / kitchen; biểu tượng trẻ em (favicon, đăng nhập, `app.ico`).

**Xong khi:** typecheck, lint, test, build qua; chạy được; đăng nhập được.

## Giai đoạn 1 — MVP → bản 0.1 ✅
| STT | Phần | Quy tắc |
|---|---|---|
| 1 | Cơ sở, phòng, năm học, phụ phí, nhân sự | |
| 2 | Lớp theo khối tuổi, sĩ số, phòng, giáo viên chủ nhiệm / phụ | BR-01..03 |
| 3 | Hồ sơ trẻ, ảnh, dị ứng; phụ huynh + người đón có ảnh, hạn ủy quyền; nhật ký xem hồ sơ | BR-04..06 |
| 4 | Điểm danh đến, nghỉ, giao trẻ đúng người, phí đón muộn, hủy lượt | BR-07..11 |
| 5 | Báo nghỉ, giờ chốt suất ăn | BR-12..13 |
| 6 | Suất ăn theo điểm danh, thực đơn tuần, cảnh báo dị ứng | BR-14..16 |
| 7 | Phí tháng, hoàn tiền ăn, giảm trừ, miễn giảm có mức | BR-17..21 |
| 8 | Thôi học, chuyển lớp, bảo lưu | BR-22..24 |
| 9 | Phiếu báo phí VietQR, thu từng phần, chống gửi trùng, hủy phiếu, hoàn tiền dư | BR-25..29 |
| 10 | Phân quyền vai trò + cơ sở, sổ liên lạc / sức khỏe / sự cố, báo cáo, bảng lương | BR-30..34 |

**Xong khi:** một tháng của trường chạy trọn trên dữ liệu mẫu (`scripts/seed-demo.mjs`): xếp lớp, báo nghỉ, điểm danh,
giao trẻ, suất ăn, lập phí, thu tiền, công nợ; test theo mã BR qua.

## Giai đoạn 2 — Mở rộng → bản 0.2
1. Thông báo phụ huynh: gửi phiếu báo phí, sổ liên lạc, sự cố qua Zalo / SMS / email (mẫu tin, lịch sử gửi).
2. In thẻ đưa đón có ảnh + mã QR; quét mã khi giao trẻ.
3. Màn hình điểm danh nhanh dạng lưới cả trường cho bảo vệ / cổng; điểm danh nhiều trẻ một lần.
4. Định lượng thực đơn, nhập kho thực phẩm, tính chi phí suất ăn theo thực tế.
5. Biểu đồ tăng trưởng cân nặng / chiều cao theo chuẩn WHO, nhắc tiêm chủng, khám định kỳ.
6. Tuyển sinh: danh sách chờ, học thử, giữ chỗ đặt cọc.

## Giai đoạn 3 — Hoàn thiện & phát hành → 1.0
- Cổng phụ huynh (bản VPS): xem điểm danh, sổ liên lạc, học phí, báo nghỉ trực tuyến.
- Hướng dẫn nhanh, dữ liệu mẫu + nút xóa; kiểm thử ở trường thật; phát hành `v1.0.0`.

## Ghi chú cho HOLO Daycare (sao chép từ khuôn này)
- Giữ hồ sơ trẻ + người đón (BR-04..06, BR-09), điểm danh / suất ăn / phí muộn, phí tháng.
- Thêm: trường / lớp ngoài của trẻ, lịch bán trú theo ngày, đón từ trường (bàn giao vào), tuyến xe đưa đón, phí theo
  ngày bên cạnh phí tháng, học bù / nghỉ bù theo chính sách.
- Đổi tên cookie phiên (`SESSION_COOKIE` trong `apps/server/src/http/app.ts`), khóa localStorage, cổng, tiền tố biến,
  biểu tượng. Cookie không phân biệt cổng: hai sản phẩm HOLO cùng chạy trên `127.0.0.1` mà trùng tên cookie sẽ đăng
  xuất lẫn nhau.
