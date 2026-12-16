# HOLO Preschool

Phần mềm quản lý **trường mầm non**: lớp theo độ tuổi (Nhà trẻ, Mầm, Chồi, Lá), hồ sơ trẻ có ảnh và dị ứng, phụ huynh và **người được ủy quyền đón**, điểm danh đến / về, **giao trẻ chỉ cho người được ủy quyền**, phí đón muộn, báo nghỉ, **suất ăn theo điểm danh**, thực đơn tuần và cảnh báo dị ứng, **phí tháng** (học phí + tiền ăn + phụ phí − miễn giảm, hoàn tiền ăn ngày nghỉ có báo), phiếu báo phí có VietQR, công nợ, sổ liên lạc, sức khỏe, sự cố. Chạy trên máy Windows không cần mạng (máy khác trong trường vào qua Wi-Fi) hoặc trên VPS gắn tên miền.

Là **khuôn nhóm trông giữ trẻ** của bộ HOLO (HOLO Daycare sao chép từ đây), dựng từ khuôn HOLO Center. Giấy phép: GPL-3.0-or-later.

> **Dữ liệu trẻ em là dữ liệu nhạy cảm.** Kế toán, bếp không mở được hồ sơ trẻ; giáo viên chỉ thấy lớp mình; mỗi lần mở hồ sơ được ghi nhật ký. Trường chịu trách nhiệm xin đồng ý của cha mẹ và bảo vệ dữ liệu: xem [SECURITY.md](SECURITY.md) và [MIEN-TRU-TRACH-NHIEM.md](MIEN-TRU-TRACH-NHIEM.md).

## Cách trường dùng

```
Đầu năm: Năm học → Lớp theo khối → Hồ sơ trẻ + người đón (ảnh) → Xếp lớp
Mỗi ngày: phụ huynh báo nghỉ trước giờ chốt → sáng Đến lớp → bếp xem số suất + dị ứng
          → sổ liên lạc, cân đo, sự cố → chiều Giao trẻ (chỉ người được ủy quyền, ghi giờ, phí muộn)
Cuối tháng: Lập phí tháng → in phiếu báo phí VietQR → thu từng phần → công nợ → kiểm két, báo cáo, chốt lương
```

Quy tắc nghiệp vụ (mã BR-xx, test đặt tên theo mã): [docs/02-dac-ta.md](docs/02-dac-ta.md). Kế hoạch: [docs/03-ke-hoach.md](docs/03-ke-hoach.md).

## Trạng thái

Bản 0.1.0 (Giai đoạn 1): cơ sở, phòng, năm học, phụ phí; lớp theo khối tuổi; hồ sơ trẻ + phụ huynh + người đón có ảnh và hạn ủy quyền; điểm danh, báo nghỉ, giao trẻ đúng người, phí đón muộn; suất ăn, thực đơn tuần, cảnh báo dị ứng; chuyển lớp, bảo lưu, thôi học, ra trường; phí tháng, miễn giảm có giới hạn, hoàn tiền ăn, phiếu báo phí VietQR, phiếu thu / hoàn chống gửi trùng, công nợ; sổ liên lạc, sức khỏe, sự cố; thu chi, kiểm két, bảng lương; báo cáo, xuất Excel; nhật ký thao tác; 6 vai trò (chủ trường, quản lý, văn phòng, kế toán, giáo viên, bếp) và phạm vi cơ sở; sao lưu; tiếng Việt / English; bản Windows và bản VPS.

## Chạy khi phát triển

Cần Node 26 và pnpm 10.

```bash
pnpm install
pnpm dev          # máy chủ :48190 (tsx watch) + giao diện Vite :5180
pnpm typecheck && pnpm lint && pnpm test
pnpm build        # apps/web/dist + apps/server/dist/main.cjs
```

Chạy bản đã build:

```bash
PS_WEB_DIR=apps/web/dist node apps/server/dist/main.cjs
```

Mở trình duyệt tại địa chỉ máy chủ in ra, tạo tài khoản chủ trường. Dữ liệu mẫu để thử: `node scripts/seed-demo.mjs http://127.0.0.1:48190` (mật khẩu tài khoản mẫu ghi vào `.devdata/tai-khoan-mau.txt`).

## Cài trên VPS

```bash
curl -fsSL https://raw.githubusercontent.com/sondv18/holo_preschool/main/deploy/install.sh -o install.sh
sudo bash install.sh
```

Docker + Caddy (HTTPS tự động), sao lưu hằng ngày. Chi tiết: [docs/04-cai-dat-vps.md](docs/04-cai-dat-vps.md).

## Biến môi trường

| Biến | Ý nghĩa | Mặc định |
|---|---|---|
| `PS_DATA_DIR` | Thư mục dữ liệu (`preschool.db`, `secret.key`, log) | `%LOCALAPPDATA%\PreschoolHoloAI\data` hoặc `~/.local/share/PreschoolHoloAI/data` |
| `PS_PORT` | Cổng | 48190 (chế độ máy tự tìm cổng trống) |
| `PS_WEB_DIR` | Thư mục giao diện đã build | — |
| `PS_SECRET` | Chuỗi bí mật để mã hóa thông tin nhạy cảm (nên đặt trên VPS); nếu trống tự sinh `secret.key` | — |
| `PS_MODE` | `desktop` hoặc `server` (VPS) | desktop |
| `PS_PUBLIC_HOSTS` | Tên miền được phép (chế độ server) | — |
| `PS_SETUP_TOKEN` | Mã bắt buộc khi tạo tài khoản chủ trên VPS | sinh ngẫu nhiên, in ra log và file `setup-token.txt` |
| `PS_HOST`, `PS_ALLOW_LAN` | Địa chỉ lắng nghe (server); cho máy khác trong LAN truy cập (desktop) | 127.0.0.1 ở desktop, 0.0.0.0 ở server |
| `PS_SECURE_COOKIE`, `PS_TRUST_PROXY` | Cookie chỉ qua HTTPS; IP proxy tin cậy (sau Caddy/Nginx) | 1; loopback,uniquelocal |
| `PS_BACKUP_DIR`, `PS_BACKUP_KEEP` | Thư mục sao lưu hằng ngày; số bản giữ lại | `<dữ liệu>/backups`; 14 |

## Cấu trúc

```
apps/server     Fastify 5 + node:sqlite, API /api/v1
apps/web        React 19 + Vite + Tailwind 4 + TanStack Query
packages/shared Kiểu dữ liệu, Zod, vai trò/quyền, bản dịch
tests           Test API bằng vitest
docs            Mô tả, đặc tả, kế hoạch
```

Tài liệu chi tiết: [docs/README.md](docs/README.md).

## Miễn trừ trách nhiệm, điều khoản bổ sung, bảo mật

HOLO Preschool được cung cấp **nguyên trạng, không có bảo hành**. Tác giả chỉ chịu trách nhiệm về bản phát hành chính thức tại kho mã này; **bản do người khác sửa đổi, đóng gói lại hoặc tải từ nguồn khác thuộc trách nhiệm của người sửa đổi, phân phối**, kể cả lỗi bảo mật do họ gây ra.

- [MIEN-TRU-TRACH-NHIEM.md](MIEN-TRU-TRACH-NHIEM.md): miễn trừ trách nhiệm (tiếng Việt, có tóm tắt tiếng Anh).
- [DIEU-KHOAN-BO-SUNG.md](DIEU-KHOAN-BO-SUNG.md): điều khoản bổ sung theo Điều 7 GPL-3 (bản sửa đổi phải ghi rõ, không dùng tên và thương hiệu HOLO, bồi hoàn).
- [SECURITY.md](SECURITY.md): cơ chế bảo mật và cách báo lỗ hổng (báo riêng, không mở issue công khai).

The additional terms under GPLv3 section 7 in `DIEU-KHOAN-BO-SUNG.md` apply to this program and all modified versions.
