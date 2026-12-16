# 01 · Mô tả sản phẩm — HOLO Preschool

## Vấn đề
Trường mầm non tư thục, nhóm lớp nhỏ thường quản lý bằng sổ tay, Excel và nhóm chat: điểm danh trên giấy, báo nghỉ
qua tin nhắn nên bếp không biết nấu bao nhiêu suất, tiền ăn ngày nghỉ hoàn sai, trẻ được giao cho người lạ vì cô mới
không nhận ra người đón, dị ứng thực phẩm chỉ nằm trong trí nhớ của cô chủ nhiệm, cuối tháng ngồi cộng tay học phí +
tiền ăn + xe + ngoại khóa rồi nhắn từng phụ huynh.

## Giải pháp
Phần mềm chạy ngay trên một máy Windows của trường (không cần mạng Internet, máy khác vào qua Wi-Fi) hoặc trên VPS:
- **Lớp theo độ tuổi** (Nhà trẻ, Mầm, Chồi, Lá) theo năm học, sĩ số, giáo viên chủ nhiệm và giáo viên phụ.
- **Hồ sơ trẻ** có ảnh, dị ứng, lưu ý sức khỏe; **phụ huynh và người được ủy quyền đón** có ảnh, quan hệ, hạn ủy quyền.
- **Điểm danh đến / về** trên điện thoại của cô; **giao trẻ chỉ cho người được ủy quyền** (xem ảnh đối chiếu), ghi giờ,
  người đón; người lạ bị chặn và ghi nhật ký; **phí đón muộn** tự tính.
- **Báo nghỉ** trước giờ chốt → **số suất ăn** đúng cho bếp, **cảnh báo dị ứng** theo thực đơn tuần.
- **Phí tháng** = học phí + tiền ăn theo ngày học + phụ phí − miễn giảm, **hoàn tiền ăn ngày nghỉ có báo** sang tháng sau;
  **phiếu báo phí** có mã VietQR; thu từng phần; công nợ.
- **Sổ liên lạc** hằng ngày, cân nặng / chiều cao, sự cố; chuyển lớp, bảo lưu, thôi học, ra trường.
- Thu chi, kiểm két, bảng lương, báo cáo chuyên cần / suất ăn / công nợ, nhật ký thao tác, xuất Excel, sao lưu.

## Người dùng
Chủ trường / hiệu trưởng, quản lý / hiệu phó, văn phòng / tuyển sinh, kế toán, giáo viên và bảo mẫu, nhà bếp.

## Dữ liệu trẻ em là dữ liệu nhạy cảm
Phân quyền chặt: kế toán và bếp không mở được hồ sơ trẻ; giáo viên chỉ thấy lớp mình; mỗi lần mở hồ sơ ghi nhật ký.
Trường chịu trách nhiệm xin đồng ý của cha mẹ và bảo vệ dữ liệu theo pháp luật (xem `SECURITY.md`,
`MIEN-TRU-TRACH-NHIEM.md`).

## Ngoài phạm vi bản 0.1
Ứng dụng / cổng cho phụ huynh, gửi tin nhắn Zalo / SMS tự động, camera, chương trình giáo dục và đánh giá theo chuẩn
Bộ, hóa đơn điện tử, đưa đón theo tuyến xe (để cho HOLO Daycare).
