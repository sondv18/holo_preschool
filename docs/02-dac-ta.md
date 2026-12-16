# 02 · Đặc tả nghiệp vụ và kỹ thuật — HOLO Preschool

Tiền lưu **số nguyên đồng**. Mốc thời gian (đến, về, báo nghỉ, tạo, sửa, hủy) lưu **mili-giây UTC**. Ngày học là
dữ liệu lịch: lưu `YYYY-MM-DD` theo múi giờ của trường; giờ chốt, giờ đón lưu `HH:MM`. Mỗi quy tắc có mã `BR-xx`;
test trong `tests/` đặt tên theo mã.

Đây là **khuôn nhóm trông giữ trẻ**: HOLO Daycare (bán trú, đưa đón) sao chép từ đây. Bốn khối lõi: *lớp theo độ
tuổi*, *hồ sơ trẻ + người đón*, *điểm danh / đón trả / suất ăn*, *phí tháng + phiếu thu*.

## 1. Quy trình một ngày, một tháng
```
Hồ sơ trẻ (phụ huynh, người được đón có ảnh, dị ứng) → xếp lớp theo năm học, khối tuổi
Mỗi ngày: phụ huynh báo nghỉ (trước giờ chốt suất ăn) → sáng điểm danh đến → bếp xem số suất + cảnh báo dị ứng
  → giáo viên ghi sổ liên lạc, cân đo, sự cố → chiều giao trẻ cho người được ủy quyền (ghi giờ, người đón, phí muộn)
Mỗi tháng: lập phí tháng (học phí + tiền ăn + phụ phí − miễn giảm, hoàn tiền ăn ngày nghỉ có báo của tháng trước)
  → in phiếu báo phí có VietQR → thu từng phần → công nợ → kiểm két, báo cáo, chốt lương
```

## 2. Danh mục
- **Cơ sở** `branches` (tạo sẵn một cơ sở khi thiết lập), **phòng** `rooms` (cơ sở, sức chứa).
- **Năm học** `school_years`: tên, từ ngày, đến ngày. Lớp thuộc một năm học.
- **Phụ phí** `services`: tên, loại (đồ dùng, ngoại khóa, xe đưa đón, khác), số tiền, chu kỳ (tháng / một lần),
  **áp cho mọi trẻ** (đồ dùng) hay **chỉ trẻ đăng ký** (xe, ngoại khóa: `child_services`, từ kỳ – đến kỳ).
- **Nhân sự** `staff`: tên, SĐT, tài khoản gắn kèm, là giáo viên (xếp làm giáo viên / bảo mẫu lớp), lương cứng có lịch sử.

## 3. Lớp
- `classes`: mã, tên, năm học, cơ sở, phòng, **khối** (`nursery` Nhà trẻ 6–36 tháng, `small` Mầm 3–4 tuổi, `medium`
  Chồi 4–5, `large` Lá 5–6), giáo viên chủ nhiệm, giáo viên phụ, sĩ số tối đa, **học phí tháng**, **tiền ăn một ngày**.
- **BR-01** Sĩ số: xếp lớp, chuyển lớp vượt sĩ số bị chặn; không hạ sĩ số dưới số trẻ đang có (`CAPACITY_BELOW`).
- **BR-02** Một phòng chỉ dùng cho một lớp đang hoạt động trong cùng năm học (`ROOM_TAKEN`); mã lớp không trùng.
- **BR-03** Tuổi trẻ lệch khung tuổi của khối: **cảnh báo**, không chặn (trẻ chậm / sớm vẫn xếp được).

## 4. Hồ sơ trẻ, phụ huynh, người đón — dữ liệu nhạy cảm
- `children`: mã tự cấp `TR0001`, họ tên, tên ở nhà, giới tính, ngày sinh, địa chỉ, **dị ứng** (danh sách nhãn: tôm,
  sữa bò…) + ghi chú dị ứng, lưu ý sức khỏe, ảnh (thu nhỏ ≤ 320 px ở trình duyệt), trạng thái
  `pending` chờ nhập học · `active` đang học · `reserved` bảo lưu · `withdrawn` thôi học · `graduated` ra trường.
- `guardians`: họ tên, quan hệ, SĐT, liên lạc chính, **được đón**, giấy tờ đối chiếu, **ủy quyền đến ngày**, ảnh, ngừng.
- **BR-04** Tìm trẻ không dấu theo tên, tên ở nhà, mã, tên / SĐT phụ huynh.
- **BR-05** Chỉ quyền `child.manage` (chủ, quản lý, văn phòng) thêm / sửa người đón; mỗi thay đổi ghi nhật ký kèm người làm.
- **BR-06** Mở hồ sơ chi tiết một trẻ ghi nhật ký `child.view` (ai xem, lúc nào). Ảnh trẻ chỉ tải khi mở hồ sơ.

## 5. Vòng đời trong lớp
- `class_members` (trẻ, lớp, từ ngày, đến ngày, lý do kết thúc) giữ lịch sử lớp; `child_pauses` giữ các đợt bảo lưu.
- **BR-22** Thôi học / ra trường: đóng lớp từ ngày thôi; tháng đó tính lại học phí theo ngày đã học, ghi có
  (`credit`) học phí ngày còn lại × tỷ lệ hoàn + tiền ăn ngày còn lại đã thu trước.
- **BR-23** Chuyển lớp: kiểm sĩ số lớp mới (BR-01), có lý do; từ ngày chuyển trẻ thuộc lớp mới, điểm danh theo lớp mới.
- **BR-24** Bảo lưu từ – đến có lý do: ngày bảo lưu không điểm danh, không tính học phí / tiền ăn; Đi học lại kết thúc sớm.

## 6. Điểm danh, báo nghỉ, giao trẻ
- `attendance` một dòng mỗi trẻ mỗi ngày (UNIQUE): trạng thái, giờ đến + người nhận + người đưa, giờ về + người giao
  + **người đón (id, tên, quan hệ chụp lại lúc giao)**, số phút muộn.
- Trạng thái trong ngày: `present` đang ở trường · `out` đã về · `notice` nghỉ có báo · `absent` nghỉ không báo · `pending` chưa đến.
- **BR-07** Không điểm danh ngày chưa tới; không điểm danh trẻ không thuộc lớp nào ngày đó hoặc đang bảo lưu.
- **BR-08** Trẻ đã đến thì không đánh nghỉ; đã đánh nghỉ mà trẻ tới vẫn bấm Đến lớp được.
- **BR-09** **Chỉ giao trẻ cho người trong danh sách** của chính trẻ đó, đang được ủy quyền, chưa hết hạn ủy quyền.
  Người khác: chặn (`PICKUP_NOT_AUTHORIZED`) **và vẫn ghi nhật ký** `pickup.denied` (ai bấm, người bị từ chối, lý do).
- **BR-10** Đón muộn: giao trẻ sau *giờ đón muộn nhất + ân hạn* tính phí theo **khối phút** (làm tròn lên) × phí mỗi
  khối, thành khoản `late` vào **kỳ tháng sau** (phiếu báo phí tháng sau).
- **BR-11** Hủy lượt điểm danh (quyền `attendance.undo`, có lý do) hủy luôn phí đón muộn của lượt đó.
- **BR-12** Báo nghỉ `leaves` từ – đến có lý do, nguồn báo; không trùng đợt đang mở; hủy báo nghỉ có lý do.
- **BR-13** Báo **trước giờ chốt suất ăn** của ngày nghỉ đầu tiên = *nghỉ có báo* (được hoàn tiền ăn); báo muộn hơn: ngày
  đó tính như nghỉ không báo, các ngày sau trong đợt vẫn được tính có báo.

## 7. Suất ăn, thực đơn, dị ứng
- **BR-14** Số suất ăn một ngày = trẻ đã đến + trẻ chưa đến nhưng không báo nghỉ (bếp nấu dư thay vì thiếu); theo lớp.
- **BR-15** Thực đơn tuần (`menu_items`: ngày, bữa sáng / trưa / chiều, món, **chất gây dị ứng**); lưu thay cả tuần.
- **BR-16** Cảnh báo dị ứng: đối chiếu nhãn dị ứng của trẻ ăn hôm đó với chất gây dị ứng của món (so không dấu,
  không phân biệt hoa thường); trẻ có dị ứng mà không trùng món vẫn liệt kê để bếp lưu ý.

## 8. Phí tháng, miễn giảm, phiếu thu
- `fee_charges` khoản phải thu: loại `tuition` học phí · `meal` tiền ăn · `service` phụ phí · `late` đón muộn ·
  `meal_refund` hoàn tiền ăn · `tuition_refund` giảm trừ học phí ngày nghỉ · `adjust` điều chỉnh · `credit` ghi có thôi học;
  có kỳ `YYYY-MM`, số lượng, đơn giá, miễn giảm + lý do, trạng thái, người lập, lý do hủy.
- **BR-17** Lập phí tháng (chạy lại không trùng, chỉ mục duy nhất theo trẻ / kỳ / loại / nguồn): học phí theo tỷ lệ
  ngày học trong tháng (vào giữa tháng, bảo lưu), tiền ăn **thu trước** theo số ngày học dự kiến (trừ ngày lễ, bảo lưu),
  phụ phí áp mọi trẻ + phụ phí đăng ký.
- **BR-18** Tháng sau quyết toán tháng trước: hoàn tiền ăn ngày nghỉ có báo × tỷ lệ hoàn (`meal_refund`).
- **BR-19** Giảm trừ học phí khi số ngày nghỉ có báo trong tháng ≥ ngưỡng chính sách (mặc định tắt), theo % cài đặt.
- **BR-20** Miễn giảm học phí (`child_discounts`) theo % hoặc số tiền mỗi tháng, từ kỳ – đến kỳ, bắt buộc lý do.
- **BR-21** Văn phòng / thu ngân miễn giảm quá *mức tối đa* trong cài đặt bị chặn; quản lý, chủ trường không giới hạn.
- **BR-25** Phiếu báo phí tháng: nợ cũ (hoặc tiền thừa) + các khoản kỳ này = số phải nộp; mã VietQR đúng số tiền,
  nội dung chuyển khoản `<mã trẻ> HP <yyyymm>`.
- **BR-26** Thu từng phần: phiếu thu bất kỳ số tiền; công nợ = phải thu − đã thu + đã hoàn.
- **BR-27** Chống gửi trùng: mỗi phiếu thu / hoàn mang `clientKey`; gửi lại cùng khóa trả phiếu cũ, không thu hai lần.
- **BR-28** Hủy phiếu có lý do; ngày đã kiểm két thì không hủy, điều chỉnh bằng phiếu hoàn / khoản điều chỉnh liên kết.
- **BR-29** Hoàn tiền chỉ khi trẻ đang dư tiền, tối đa bằng số dư.

## 9. Sổ liên lạc, sức khỏe, sự cố
- **BR-32** Sổ liên lạc mỗi trẻ mỗi ngày (ăn, ngủ, vệ sinh, hoạt động, nhận xét), cân nặng / chiều cao, sự cố (giờ,
  loại, mô tả, xử lý, đã báo phụ huynh) đều ghi người ghi; giáo viên chỉ ghi cho trẻ lớp mình.

## 10. Phân quyền, cơ sở, nhật ký
| Vai trò | Được làm |
|---|---|
| Chủ trường `owner` | Mọi việc, tài khoản, cài đặt, mở chốt kỳ lương |
| Quản lý `manager` | Mọi nghiệp vụ trừ tài khoản, cài đặt, chốt kỳ lương |
| Văn phòng `office` | Lớp, hồ sơ trẻ, người đón, xếp / chuyển / bảo lưu, điểm danh, xem suất ăn, thu học phí |
| Kế toán `cashier` | Học phí, phiếu thu, công nợ, thu chi — **không xem hồ sơ trẻ** |
| Giáo viên `teacher` | Chỉ lớp mình: điểm danh, giao trẻ, sổ liên lạc, sức khỏe, sự cố, xem suất ăn |
| Bếp `kitchen` | Suất ăn, thực đơn, cảnh báo dị ứng — không xem hồ sơ trẻ |
- **BR-30** Kiểm quyền ở máy chủ cho từng API (`requirePerm`); giao diện chỉ ẩn bớt nút.
- **BR-31** Tài khoản gắn cơ sở chỉ thấy lớp, trẻ, phiếu của cơ sở đó.
- **BR-33** Báo cáo kỳ: sĩ số, chuyên cần (tỷ lệ có mặt / ngày trẻ), suất ăn đã phục vụ, chi phí thực phẩm mỗi suất
  (chi nhóm *Thực phẩm* trong sổ thu chi / số suất), đón muộn, phải thu theo khoản, thực thu theo cách trả, công nợ;
  xuất Excel. Đối soát cuối ngày bằng kiểm két (giữ từ khuôn).
- **BR-34** Bảng lương: lương cứng chia theo ngày + thưởng − phạt − tạm ứng; chủ trường chốt kỳ, mở chốt có lý do.
- Nhật ký thao tác `audit_log` ghi người, thời điểm, hành động, đối tượng, dữ liệu kèm (lý do hủy, miễn giảm, chuyển lớp…).

## 11. Chính sách (Cài đặt › Trường & chính sách)
Ngày học trong tuần (mặc định T2–T6), ngày nghỉ lễ, giờ chốt suất ăn (08:30), tỷ lệ hoàn tiền ăn (100 %), giờ đón muộn
nhất (17:15), ân hạn (10 phút), khối phút (15), phí mỗi khối (20.000 đ), ngưỡng giảm trừ học phí (0 = tắt), % giảm
trừ (50), miễn giảm tối đa không cần quản lý (10 %).

## 12. Kỹ thuật
- Mọi route trong `apps/server/src/http/routes.ts` (`/api/v1/...`), kiểm quyền `app/perm.ts`, phạm vi `app/scope.ts`.
- Module: `catalog.ts` (cơ sở, phòng, năm học, phụ phí, nhân sự), `classes.ts`, `children.ts` (hồ sơ, người đón,
  vòng đời, sổ liên lạc, sức khỏe, sự cố), `attendance.ts` (báo nghỉ, điểm danh, giao trẻ, phí muộn), `meals.ts`
  (thực đơn, suất ăn, tổng quan), `fees.ts`, `cash.ts`, `payroll.ts`, `reports.ts`.
- Màn hình: Tổng quan, Điểm danh, Lớp học, Trẻ (hồ sơ 4 thẻ), Suất ăn, Học phí, Danh mục, Nhân sự, Thu chi, Tiền lương,
  Nhật ký, Cài đặt; trang in phiếu thu (khổ 80/58 mm) và phiếu báo phí (A5).
- Cập nhật trực tiếp giữa các máy qua SSE (`classes`, `children`, `attendance`, `meals`, `fees`, `catalog`, `payroll`).
