// SPDX-License-Identifier: GPL-3.0-or-later
// Nội dung các tour của HOLO Preschool. Chỉ là dữ liệu: câu tiếng Việt gốc (dịch ở ../i18n.ts) + tên data-tour.
// Thêm tour mới: viết một TourDef, thêm vào TOURS, gắn data-tour="..." vào JSX của màn tương ứng,
// thêm bản dịch tiếng Anh vào ../i18n.en.ts. onboarding.test.ts tự kiểm tra selector có trong mã nguồn.
// Quyền (perms) lấy theo menu ở components/Layout.tsx và ROLE_PERMISSIONS ở packages/shared/src/roles.ts.
import type { ChecklistItemDef, JourneyDef, TourDef } from '../types.ts';

const welcome: TourDef = {
  id: 'welcome',
  title: 'Chào mừng đến HOLO Preschool',
  screen: 'Tổng quan',
  summary: 'Làm quen menu, ngôn ngữ và danh sách việc cần làm.',
  routes: ['/dashboard'],
  steps: [
    {
      route: '/dashboard',
      title: 'Chào mừng đến HOLO Preschool',
      body: 'Hướng dẫn sẽ đi lần lượt qua các màn chính của trường. Bấm "Tiếp" để xem, "Bỏ qua" để dừng; mở lại và tiếp tục bất cứ lúc nào ở mục Hướng dẫn.',
    },
    {
      target: ['nav-main', 'nav-mobile-menu'],
      title: 'Menu chính',
      body: 'Điểm danh, lớp học, trẻ, suất ăn, học phí... Bạn chỉ thấy các màn mà tài khoản được phép dùng; giáo viên chỉ thấy lớp mình phụ trách, nhà bếp chỉ thấy suất ăn.',
      side: 'right',
    },
    {
      target: 'lang-switch',
      optional: true,
      title: 'Tiếng Việt / English',
      body: 'Đổi ngôn ngữ giao diện ngay tại đây. Lưu riêng trên từng máy.',
      side: 'top',
    },
    {
      target: 'onb-checklist',
      route: '/dashboard',
      optional: true,
      title: 'Việc cần làm để bắt đầu',
      body: 'Danh sách 6 việc tự đánh dấu khi bạn làm xong (tính từ dữ liệu của trường). Bấm một việc để được hướng dẫn từng bước.',
      side: 'bottom',
    },
    {
      target: 'onb-help',
      title: 'Cần trợ giúp?',
      body: 'Nút ❓ ở góc màn hình mở hướng dẫn từ màn đang xem đến hết, hoặc chỉ màn đó. Trang Hướng dẫn trong menu cho xem lại toàn bộ hoặc tiếp tục từ chỗ dừng.',
      side: 'left',
    },
  ],
};

const schoolInfo: TourDef = {
  id: 'school-info',
  title: 'Thông tin trường',
  screen: 'Cài đặt trường',
  summary: 'Tên, địa chỉ, số điện thoại, chính sách điểm danh, suất ăn, học phí, tài khoản nhận chuyển khoản.',
  routes: ['/settings'],
  perms: ['settings.manage'],
  steps: [
    {
      target: 'settings-shop',
      route: '/settings',
      title: 'Thông tin trường',
      body: 'Điền tên, địa chỉ, số điện thoại. Các thông tin này hiện trên giao diện, phiếu báo phí và phiếu thu.',
      side: 'bottom',
    },
    {
      target: 'settings-policy',
      optional: true,
      title: 'Chính sách điểm danh, suất ăn, học phí',
      body: 'Ngày học trong tuần, giờ chốt báo nghỉ để trừ tiền ăn, giờ đón muộn nhất và phí đón muộn, mức miễn giảm tối đa, ngày nghỉ lễ.',
      side: 'top',
    },
    {
      target: 'settings-bank',
      optional: true,
      title: 'Tài khoản nhận chuyển khoản',
      body: 'Chọn ngân hàng và số tài khoản để phiếu báo phí và phiếu thu hiện mã VietQR: phụ huynh quét là chuyển đúng số tiền.',
      side: 'top',
    },
    {
      target: 'settings-save',
      title: 'Lưu thay đổi',
      body: 'Bấm "Lưu thay đổi" sau khi sửa. Việc này trong danh sách tự đánh dấu xong khi đã có số điện thoại hoặc địa chỉ.',
      side: 'bottom',
    },
  ],
};

const catalog: TourDef = {
  id: 'catalog',
  title: 'Năm học, phụ phí, phòng',
  screen: 'Danh mục',
  summary: 'Khai báo năm học, các khoản phụ phí (đồ dùng, xe đưa đón, ngoại khóa), phòng học và cơ sở.',
  routes: ['/catalog'],
  perms: ['catalog.manage'],
  steps: [
    {
      target: 'catalog-tabs',
      route: '/catalog',
      title: 'Năm học, phụ phí, phòng học, cơ sở',
      body: 'Mỗi thẻ là một danh mục: năm học (ngày bắt đầu, kết thúc), phụ phí theo tháng hoặc một lần, phòng học (sức chứa) và cơ sở.',
      side: 'bottom',
    },
    {
      target: 'catalog-add',
      title: 'Thêm mới',
      body: 'Bấm "+ Thêm" để tạo mục mới theo thẻ đang mở.',
      side: 'bottom',
    },
    {
      target: 'catalog-list',
      optional: true,
      title: 'Danh sách',
      body: 'Bấm vào một dòng để sửa. Mục ngừng dùng thì tắt thay vì xóa, dữ liệu cũ vẫn giữ nguyên.',
      side: 'top',
    },
  ],
};

const staff: TourDef = {
  id: 'staff',
  title: 'Giáo viên và nhân sự',
  screen: 'Nhân sự',
  summary: 'Giáo viên, bảo mẫu, cấp dưỡng, văn phòng; tài khoản đăng nhập theo vai trò.',
  routes: ['/staff'],
  perms: ['catalog.manage'],
  steps: [
    {
      target: 'staff-add',
      route: '/staff',
      title: 'Thêm nhân sự',
      body: 'Khai báo giáo viên, bảo mẫu, cấp dưỡng, văn phòng: số điện thoại, lương cứng. Chỉ tạo tài khoản đăng nhập khi người đó cần dùng phần mềm.',
      side: 'bottom',
    },
    {
      target: 'staff-list',
      optional: true,
      title: 'Vai trò và quyền',
      body: 'Mỗi tài khoản có một vai trò: giáo viên chỉ thấy lớp mình, kế toán chỉ thấy học phí, nhà bếp chỉ thấy suất ăn. Người nghỉ việc thì bỏ chọn Đang làm, lịch sử vẫn giữ.',
      side: 'top',
    },
  ],
};

const classes: TourDef = {
  id: 'classes',
  title: 'Lớp học',
  screen: 'Lớp học',
  summary: 'Lớp theo độ tuổi (nhà trẻ, mầm, chồi, lá), giáo viên phụ trách, sĩ số, học phí, tiền ăn.',
  routes: ['/classes'],
  perms: ['class.view'],
  steps: [
    {
      target: 'classes-new',
      route: '/classes',
      optional: true,
      title: 'Thêm lớp',
      body: 'Chọn năm học, khối tuổi, phòng, giáo viên chủ nhiệm và bảo mẫu, sĩ số tối đa, học phí tháng và tiền ăn mỗi ngày.',
      side: 'bottom',
    },
    {
      target: 'classes-filter',
      route: '/classes',
      title: 'Lọc theo năm học',
      body: 'Xem lớp của từng năm học; chọn hiện cả lớp đã đóng khi cần tra lại.',
      side: 'bottom',
    },
    {
      target: 'classes-list',
      optional: true,
      title: 'Chi tiết lớp',
      body: 'Mỗi lớp hiện sĩ số, phòng, giáo viên, học phí. Bấm vào lớp để xem danh sách trẻ và sửa thông tin lớp.',
      side: 'top',
    },
  ],
};

const children: TourDef = {
  id: 'children',
  title: 'Trẻ và phụ huynh',
  screen: 'Trẻ',
  summary: 'Hồ sơ trẻ, dị ứng, phụ huynh và người được ủy quyền đón kèm ảnh.',
  routes: ['/children'],
  perms: ['child.view'],
  steps: [
    {
      target: 'children-add',
      route: '/children',
      optional: true,
      title: 'Thêm trẻ',
      body: 'Nhập họ tên, ngày sinh, dị ứng, sức khỏe rồi xếp vào lớp. Xuất Excel danh sách khi cần.',
      side: 'bottom',
    },
    {
      target: 'children-filter',
      route: '/children',
      title: 'Tìm trẻ',
      body: 'Tìm theo tên, mã, tên hoặc số điện thoại phụ huynh; lọc theo trạng thái và lớp.',
      side: 'bottom',
    },
    {
      target: 'children-list',
      optional: true,
      title: 'Hồ sơ trẻ',
      body: 'Bấm vào một trẻ để thêm phụ huynh và người được đón (có ảnh, hạn ủy quyền), báo nghỉ, chuyển lớp, ghi sổ liên lạc, cân đo, sự cố và xem học phí. Mỗi lần mở hồ sơ đều ghi nhật ký.',
      side: 'top',
    },
  ],
};

const attendance: TourDef = {
  id: 'attendance',
  title: 'Điểm danh và giao trẻ',
  screen: 'Điểm danh',
  summary: 'Nhận trẻ buổi sáng, giao trẻ cho đúng người được đón, báo nghỉ, nhận xét trong ngày.',
  routes: ['/attendance'],
  perms: ['attendance.mark'],
  steps: [
    {
      target: 'attendance-pick',
      route: '/attendance',
      title: 'Chọn lớp và ngày',
      body: 'Chọn lớp cần điểm danh. Ngày đã qua chỉ để xem lại, không đón trả.',
      side: 'bottom',
    },
    {
      target: 'attendance-counts',
      optional: true,
      title: 'Tình hình trong ngày',
      body: 'Chưa đến, đang ở trường, đã về, nghỉ có báo, nghỉ không báo. Bấm một ô để lọc danh sách.',
      side: 'bottom',
    },
    {
      target: 'attendance-roll',
      optional: true,
      title: 'Nhận trẻ, giao trẻ',
      body: 'Bấm "Đến lớp" khi nhận trẻ. Lúc về bấm "Giao trẻ": chỉ chọn được người có trong danh sách đón, có ảnh để đối chiếu; người không được ủy quyền bị chặn và ghi nhật ký. Đón muộn tự tính phí.',
      side: 'top',
    },
  ],
};

const meals: TourDef = {
  id: 'meals',
  title: 'Suất ăn và thực đơn',
  screen: 'Suất ăn',
  summary: 'Số suất ăn trong ngày theo điểm danh, thực đơn tuần, cảnh báo dị ứng.',
  routes: ['/meals'],
  perms: ['meal.view'],
  steps: [
    {
      target: 'meals-tabs',
      route: '/meals',
      title: 'Suất ăn trong ngày, thực đơn tuần',
      body: 'Thẻ đầu cho bếp biết hôm nay nấu bao nhiêu suất. Thẻ Thực đơn tuần để lập món sáng, trưa, chiều và ghi chất gây dị ứng.',
      side: 'bottom',
    },
    {
      target: 'meals-count',
      optional: true,
      title: 'Tổng suất ăn',
      body: 'Tính từ trẻ đã đến và trẻ chưa đến nhưng không báo nghỉ. Báo nghỉ trước giờ chốt thì không tính suất và được trừ tiền ăn.',
      side: 'bottom',
    },
    {
      target: 'meals-allergy',
      optional: true,
      title: 'Cảnh báo dị ứng',
      body: 'Danh sách trẻ dị ứng trong ngày. Món có chất trùng với dị ứng của bé nào thì hiện "Trùng món" để bếp đổi món riêng.',
      side: 'top',
    },
  ],
};

const fees: TourDef = {
  id: 'fees',
  title: 'Học phí và công nợ',
  screen: 'Học phí',
  summary: 'Lập phí tháng, phiếu báo phí, phiếu thu, công nợ từng trẻ.',
  routes: ['/fees'],
  perms: ['fee.view'],
  steps: [
    {
      target: 'fees-tabs',
      route: '/fees',
      title: 'Công nợ, phiếu thu, phiếu báo phí, lập phí tháng',
      body: 'Lập phí tháng: tạo học phí, tiền ăn, phụ phí cho cả trường trong một lần. Phiếu báo phí: in khổ A5 có mã VietQR gửi phụ huynh. Phiếu thu, phiếu hoàn: in lại, hủy có lý do.',
      side: 'bottom',
    },
    {
      target: 'fees-debts',
      title: 'Trẻ nào còn nợ',
      body: 'Tìm trẻ, xem tổng nợ. Thu tiền ở thẻ Học phí trong hồ sơ trẻ: tiền mặt, chuyển khoản hoặc thẻ, thu từng phần được.',
      side: 'bottom',
    },
    {
      target: 'fees-export',
      title: 'Xuất Excel',
      body: 'Tải danh sách công nợ về máy để nhắc phụ huynh hoặc gửi kế toán.',
      side: 'left',
    },
  ],
};

const reports: TourDef = {
  id: 'reports',
  title: 'Báo cáo',
  screen: 'Báo cáo',
  summary: 'Thực thu, chuyên cần, suất ăn, đón muộn, công nợ; in và xuất Excel.',
  routes: ['/dashboard'],
  perms: ['report.view'],
  steps: [
    {
      target: 'reports-filter',
      route: '/dashboard',
      title: 'Chọn kỳ báo cáo',
      body: 'Hôm nay, tuần này, tháng này, tháng trước hoặc khoảng ngày tùy ý.',
      side: 'bottom',
    },
    {
      target: 'reports-stats',
      optional: true,
      title: 'Số liệu chính',
      body: 'Đã thu, trẻ đang học, chuyên cần, công nợ hiện tại. Bên dưới là thực thu theo ngày, sĩ số và chuyên cần theo lớp, suất ăn và chi phí thực phẩm.',
      side: 'bottom',
    },
    {
      target: 'reports-export',
      title: 'In và xuất Excel',
      body: 'In báo cáo hoặc tải file Excel để lưu trữ, gửi kế toán.',
      side: 'left',
    },
  ],
};

export const TOURS: TourDef[] = [welcome, schoolInfo, catalog, staff, classes, children, attendance, meals, fees, reports];

/**
 * Hành trình đầy đủ theo thứ tự nghiệp vụ trường mầm non: cài đặt trường → năm học, phụ phí, phòng → giáo viên
 * → lớp → trẻ, phụ huynh, người đón → điểm danh, giao trẻ → suất ăn, thực đơn → học phí → báo cáo.
 * Màn người dùng không có quyền thì tự bỏ qua (giáo viên: Tổng quan → Lớp → Trẻ → Điểm danh → Suất ăn).
 */
export const FULL_JOURNEY: JourneyDef = {
  id: 'journey-full',
  title: 'Hướng dẫn đầy đủ',
  summary: 'Đi lần lượt qua các màn chính, từ cài đặt trường, mở lớp, nhập hồ sơ trẻ tới điểm danh, suất ăn, học phí và báo cáo.',
  tourIds: ['welcome', 'school-info', 'catalog', 'staff', 'classes', 'children', 'attendance', 'meals', 'fees', 'reports'],
  autoStartRoles: ['owner'],
};
export const JOURNEYS: JourneyDef[] = [FULL_JOURNEY];

/** Checklist người mới (chỉ hiện cho chủ trường, xem CHECKLIST_PERM). Mọi việc tính từ dữ liệu thật (facts.ts). */
export const CHECKLIST: ChecklistItemDef[] = [
  { id: 'school-info', title: 'Điền thông tin trường', tourId: 'school-info', fact: 'schoolInfo' },
  { id: 'first-class', title: 'Tạo lớp đầu tiên', tourId: 'classes', fact: 'hasClass' },
  { id: 'first-child', title: 'Nhập hồ sơ trẻ đầu tiên', tourId: 'children', fact: 'hasChild' },
  { id: 'attendance', title: 'Điểm danh ngày đầu tiên', tourId: 'attendance', fact: 'hasAttendance' },
  { id: 'menu', title: 'Lập thực đơn tuần này', tourId: 'meals', fact: 'hasMenu' },
  { id: 'first-payment', title: 'Thu học phí đầu tiên', tourId: 'fees', fact: 'hasPayment' },
];

/** Quyền cần có để thấy checklist người mới (chủ trường). */
export const CHECKLIST_PERM = 'settings.manage';
