// SPDX-License-Identifier: GPL-3.0-or-later
// Bản dịch tiếng Anh của module Hướng dẫn. Khóa = câu tiếng Việt gốc (như packages/shared/src/i18n/en).
// Để riêng trong module để chép sang app HOLO khác chỉ cần chép cả thư mục onboarding/.
const en: Record<string, string> = {
  // Giao diện chung
  'Hướng dẫn': 'Guide',
  'Hướng dẫn màn này': 'Guide for this screen',
  'Tiếp': 'Next',
  'Trước': 'Back',
  'Xong': 'Done',
  'Đóng': 'Close',
  'Bước {current}/{total}': 'Step {current}/{total}',
  'Xem': 'Start',
  'Xem lại': 'Replay',
  'Đã xem': 'Viewed',
  'Có cập nhật': 'Updated',
  'Mới': 'New',
  'Tất cả hướng dẫn': 'All guides',
  'Hướng dẫn từng bước': 'Step-by-step guides',
  'Bấm "Xem" để được chỉ từng bước ngay trên màn hình. Chỉ liệt kê các màn tài khoản của bạn được dùng.':
    'Click "Start" for an on-screen walkthrough. Only screens your account can use are listed.',
  'Hiện lại hướng dẫn cho người mới': 'Show beginner guides again',
  'Đã bật lại hướng dẫn cho người mới.': 'Beginner guides are back on.',
  'Bật hướng dẫn và mẹo trên màn hình': 'Show on-screen guides and tips',
  'Tắt thì không tự hiện hướng dẫn, ẩn nút ❓ và danh sách việc cần làm. Lưu riêng trên máy này cho tài khoản của bạn.':
    'When off, guides no longer start on their own and the ❓ button and to-do list are hidden. Saved on this device for your account.',
  'Hướng dẫn đang tắt. Bật lại để dùng nút ❓ và danh sách việc cần làm.': 'Guides are turned off. Turn them on to use the ❓ button and the to-do list.',
  'Hướng dẫn đã bị tắt khi đóng gói phần mềm.': 'Guides were disabled when this build was made.',
  'Hướng dẫn nhanh (văn bản)': 'Quick guide (text)',
  'Bản hướng dẫn dạng chữ hiện có bằng tiếng Việt.': 'The text guide is currently available in Vietnamese only.',
  'Không mở được hướng dẫn trên màn này.': 'Could not open the guide on this screen.',
  'Màn này chưa có hướng dẫn từng bước. Xem tất cả hướng dẫn?': 'This screen has no walkthrough yet. See all guides?',
  // Checklist
  'Việc cần làm để bắt đầu': 'Getting started',
  'Bấm một việc để được hướng dẫn từng bước.': 'Click a task for a step-by-step walkthrough.',
  '{done}/{total} việc': '{done}/{total} tasks',
  'Thu gọn': 'Collapse',
  'Mở rộng': 'Expand',
  'Ẩn': 'Hide',
  'Hiện danh sách việc cần làm': 'Show the to-do list',
  'Đã ẩn danh sách việc cần làm. Mở lại ở trang Hướng dẫn.': 'To-do list hidden. Reopen it from the Guide page.',
  'Tuyệt vời! Bạn đã hoàn thành các bước bắt đầu.': 'Great! You have finished getting started.',
  'Điền thông tin trường': 'Fill in school details',
  'Tạo lớp đầu tiên': 'Create your first class',
  'Nhập hồ sơ trẻ đầu tiên': 'Add your first child profile',
  'Điểm danh ngày đầu tiên': 'Take attendance for the first day',
  'Lập thực đơn tuần này': "Plan this week's menu",
  'Thu học phí đầu tiên': 'Collect the first fee payment',
  'Có gì mới': "What's new",
  // Tour: Chào mừng
  'Chào mừng đến HOLO Preschool': 'Welcome to HOLO Preschool',
  'Làm quen menu, ngôn ngữ và danh sách việc cần làm.': 'Get to know the menu, language switch and to-do list.',
  'Hướng dẫn sẽ đi lần lượt qua các màn chính của trường. Bấm "Tiếp" để xem, "Bỏ qua" để dừng; mở lại và tiếp tục bất cứ lúc nào ở mục Hướng dẫn.':
    'The guide walks through the main screens of your school. Click "Next" to continue or "Skip" to stop; reopen it and continue any time from the Guide page.',
  'Menu chính': 'Main menu',
  'Điểm danh, lớp học, trẻ, suất ăn, học phí... Bạn chỉ thấy các màn mà tài khoản được phép dùng; giáo viên chỉ thấy lớp mình phụ trách, nhà bếp chỉ thấy suất ăn.':
    'Attendance, classes, children, meals, fees... You only see the screens your account may use; teachers see only their own classes and the kitchen sees only meals.',
  'Tiếng Việt / English': 'Tiếng Việt / English',
  'Đổi ngôn ngữ giao diện ngay tại đây. Lưu riêng trên từng máy.': 'Switch the interface language here. Saved separately on each device.',
  'Danh sách 6 việc tự đánh dấu khi bạn làm xong (tính từ dữ liệu của trường). Bấm một việc để được hướng dẫn từng bước.':
    'Six tasks that tick themselves off as you complete them (based on your school data). Click one for a step-by-step walkthrough.',
  'Cần trợ giúp?': 'Need help?',
  'Nút ❓ ở góc màn hình mở hướng dẫn từ màn đang xem đến hết, hoặc chỉ màn đó. Trang Hướng dẫn trong menu cho xem lại toàn bộ hoặc tiếp tục từ chỗ dừng.':
    'The ❓ button in the corner opens the guide from the current screen to the end, or just that screen. The Guide page in the menu replays everything or continues where you left off.',
  // Tour: Cài đặt trường
  'Thông tin trường': 'School details',
  'Cài đặt trường': 'School settings',
  'Tên, địa chỉ, số điện thoại, chính sách điểm danh, suất ăn, học phí, tài khoản nhận chuyển khoản.':
    'Name, address, phone, attendance, meal and fee policies, and the bank account for transfers.',
  'Điền tên, địa chỉ, số điện thoại. Các thông tin này hiện trên giao diện, phiếu báo phí và phiếu thu.':
    'Enter the name, address and phone number. They appear in the app, on fee notices and on receipts.',
  'Chính sách điểm danh, suất ăn, học phí': 'Attendance, meal and fee policy',
  'Ngày học trong tuần, giờ chốt báo nghỉ để trừ tiền ăn, giờ đón muộn nhất và phí đón muộn, mức miễn giảm tối đa, ngày nghỉ lễ.':
    'School days of the week, the absence cut-off time for meal refunds, the latest pickup time and late fee, the maximum discount, and holidays.',
  'Tài khoản nhận chuyển khoản': 'Bank account for transfers',
  'Chọn ngân hàng và số tài khoản để phiếu báo phí và phiếu thu hiện mã VietQR: phụ huynh quét là chuyển đúng số tiền.':
    'Choose a bank and account number so fee notices and receipts show a VietQR code: parents scan it to transfer the exact amount.',
  'Lưu thay đổi': 'Save changes',
  'Bấm "Lưu thay đổi" sau khi sửa. Việc này trong danh sách tự đánh dấu xong khi đã có số điện thoại hoặc địa chỉ.':
    'Click "Save changes" after editing. This to-do item ticks itself off once a phone number or address is filled in.',
  // Tour: Danh mục
  'Năm học, phụ phí, phòng': 'School years, extra fees, rooms',
  'Danh mục': 'Catalog',
  'Khai báo năm học, các khoản phụ phí (đồ dùng, xe đưa đón, ngoại khóa), phòng học và cơ sở.':
    'Set up school years, extra fees (supplies, school bus, extracurriculars), classrooms and campuses.',
  'Năm học, phụ phí, phòng học, cơ sở': 'School years, extra fees, classrooms, campuses',
  'Mỗi thẻ là một danh mục: năm học (ngày bắt đầu, kết thúc), phụ phí theo tháng hoặc một lần, phòng học (sức chứa) và cơ sở.':
    'Each tab is one list: school years (start and end dates), monthly or one-off extra fees, classrooms (capacity) and campuses.',
  'Thêm mới': 'Add new',
  'Bấm "+ Thêm" để tạo mục mới theo thẻ đang mở.': 'Click "+ Add" to create a new item in the open tab.',
  'Danh sách': 'List',
  'Bấm vào một dòng để sửa. Mục ngừng dùng thì tắt thay vì xóa, dữ liệu cũ vẫn giữ nguyên.':
    'Click a row to edit it. Turn off items you no longer use instead of deleting them; old records stay intact.',
  // Tour: Nhân sự
  'Giáo viên và nhân sự': 'Teachers and staff',
  'Nhân sự': 'Staff',
  'Giáo viên, bảo mẫu, cấp dưỡng, văn phòng; tài khoản đăng nhập theo vai trò.': 'Teachers, nannies, cooks and office staff; sign-in accounts by role.',
  'Thêm nhân sự': 'Add staff',
  'Khai báo giáo viên, bảo mẫu, cấp dưỡng, văn phòng: số điện thoại, lương cứng. Chỉ tạo tài khoản đăng nhập khi người đó cần dùng phần mềm.':
    'Add teachers, nannies, cooks and office staff with their phone and base salary. Create a sign-in account only for people who need to use the app.',
  'Vai trò và quyền': 'Roles and permissions',
  'Mỗi tài khoản có một vai trò: giáo viên chỉ thấy lớp mình, kế toán chỉ thấy học phí, nhà bếp chỉ thấy suất ăn. Người nghỉ việc thì bỏ chọn Đang làm, lịch sử vẫn giữ.':
    'Each account has one role: teachers see only their class, accountants only fees, the kitchen only meals. When someone leaves, untick Active; their history stays.',
  // Tour: Lớp học
  'Lớp học': 'Classes',
  'Lớp theo độ tuổi (nhà trẻ, mầm, chồi, lá), giáo viên phụ trách, sĩ số, học phí, tiền ăn.':
    'Classes by age group (toddlers, pre-K levels), homeroom teachers, class size, tuition and meal price.',
  'Thêm lớp': 'Add a class',
  'Chọn năm học, khối tuổi, phòng, giáo viên chủ nhiệm và bảo mẫu, sĩ số tối đa, học phí tháng và tiền ăn mỗi ngày.':
    'Choose the school year, age group, room, homeroom teacher and nanny, maximum size, monthly tuition and daily meal price.',
  'Lọc theo năm học': 'Filter by school year',
  'Xem lớp của từng năm học; chọn hiện cả lớp đã đóng khi cần tra lại.': 'See the classes of each school year; choose to include closed classes when you need to look back.',
  'Chi tiết lớp': 'Class details',
  'Mỗi lớp hiện sĩ số, phòng, giáo viên, học phí. Bấm vào lớp để xem danh sách trẻ và sửa thông tin lớp.':
    'Each class shows its size, room, teachers and tuition. Click a class to see its children and edit it.',
  // Tour: Trẻ
  'Trẻ và phụ huynh': 'Children and parents',
  'Trẻ': 'Children',
  'Hồ sơ trẻ, dị ứng, phụ huynh và người được ủy quyền đón kèm ảnh.': 'Child profiles, allergies, parents and authorized pickup people with photos.',
  'Thêm trẻ': 'Add a child',
  'Nhập họ tên, ngày sinh, dị ứng, sức khỏe rồi xếp vào lớp. Xuất Excel danh sách khi cần.':
    'Enter the full name, date of birth, allergies and health notes, then place the child in a class. Export the list to Excel when needed.',
  'Tìm trẻ': 'Find a child',
  'Tìm theo tên, mã, tên hoặc số điện thoại phụ huynh; lọc theo trạng thái và lớp.': "Search by name, code, or a parent's name or phone; filter by status and class.",
  'Hồ sơ trẻ': 'Child profile',
  'Bấm vào một trẻ để thêm phụ huynh và người được đón (có ảnh, hạn ủy quyền), báo nghỉ, chuyển lớp, ghi sổ liên lạc, cân đo, sự cố và xem học phí. Mỗi lần mở hồ sơ đều ghi nhật ký.':
    'Click a child to add parents and pickup people (with photos and authorization dates), report absences, change class, write the daily log, record growth and incidents, and see fees. Every profile view is logged.',
  // Tour: Điểm danh
  'Điểm danh và giao trẻ': 'Attendance and pickup',
  'Điểm danh': 'Attendance',
  'Nhận trẻ buổi sáng, giao trẻ cho đúng người được đón, báo nghỉ, nhận xét trong ngày.':
    'Check children in each morning, hand them over only to authorized people, record absences and daily notes.',
  'Chọn lớp và ngày': 'Choose class and day',
  'Chọn lớp cần điểm danh. Ngày đã qua chỉ để xem lại, không đón trả.': 'Choose the class to take attendance for. Past days are view-only.',
  'Tình hình trong ngày': "Today's status",
  'Chưa đến, đang ở trường, đã về, nghỉ có báo, nghỉ không báo. Bấm một ô để lọc danh sách.':
    'Not arrived, at school, gone home, absent with notice, absent without notice. Click a badge to filter the list.',
  'Nhận trẻ, giao trẻ': 'Check in, hand over',
  'Bấm "Đến lớp" khi nhận trẻ. Lúc về bấm "Giao trẻ": chỉ chọn được người có trong danh sách đón, có ảnh để đối chiếu; người không được ủy quyền bị chặn và ghi nhật ký. Đón muộn tự tính phí.':
    'Click "Check in" when a child arrives. At home time click "Hand over": only people on the pickup list can be chosen, with photos to compare; anyone else is blocked and logged. Late pickups are charged automatically.',
  // Tour: Suất ăn
  'Suất ăn và thực đơn': 'Meals and menu',
  'Suất ăn': 'Meals',
  'Số suất ăn trong ngày theo điểm danh, thực đơn tuần, cảnh báo dị ứng.': "Today's meal count from attendance, the weekly menu and allergy warnings.",
  'Suất ăn trong ngày, thực đơn tuần': "Today's meals, weekly menu",
  'Thẻ đầu cho bếp biết hôm nay nấu bao nhiêu suất. Thẻ Thực đơn tuần để lập món sáng, trưa, chiều và ghi chất gây dị ứng.':
    'The first tab tells the kitchen how many meals to cook today. The Weekly menu tab plans breakfast, lunch and afternoon snack and lists allergens.',
  'Tổng suất ăn': 'Total meals',
  'Tính từ trẻ đã đến và trẻ chưa đến nhưng không báo nghỉ. Báo nghỉ trước giờ chốt thì không tính suất và được trừ tiền ăn.':
    'Counts children who arrived plus those not yet here without an absence notice. Absences reported before the cut-off are not counted and are refunded.',
  'Cảnh báo dị ứng': 'Allergy warnings',
  'Danh sách trẻ dị ứng trong ngày. Món có chất trùng với dị ứng của bé nào thì hiện "Trùng món" để bếp đổi món riêng.':
    'Children with allergies eating today. When a dish contains something a child is allergic to, it is flagged so the kitchen can make a separate dish.',
  // Tour: Học phí
  'Học phí và công nợ': 'Fees and balances',
  'Học phí': 'Fees',
  'Lập phí tháng, phiếu báo phí, phiếu thu, công nợ từng trẻ.': 'Monthly billing, fee notices, receipts and each child’s balance.',
  'Công nợ, phiếu thu, phiếu báo phí, lập phí tháng': 'Balances, receipts, fee notices, monthly billing',
  'Lập phí tháng: tạo học phí, tiền ăn, phụ phí cho cả trường trong một lần. Phiếu báo phí: in khổ A5 có mã VietQR gửi phụ huynh. Phiếu thu, phiếu hoàn: in lại, hủy có lý do.':
    'Monthly billing creates tuition, meal and extra charges for the whole school at once. Fee notices print on A5 with a VietQR code for parents. Receipts and refunds can be reprinted or voided with a reason.',
  'Trẻ nào còn nợ': 'Who still owes',
  'Tìm trẻ, xem tổng nợ. Thu tiền ở thẻ Học phí trong hồ sơ trẻ: tiền mặt, chuyển khoản hoặc thẻ, thu từng phần được.':
    'Find a child and see the total owed. Collect payment on the Fees tab of the child profile: cash, transfer or card, partial payments allowed.',
  'Xuất Excel': 'Export to Excel',
  'Tải danh sách công nợ về máy để nhắc phụ huynh hoặc gửi kế toán.': 'Download the balance list to remind parents or send to your accountant.',
  // Tour: Thu chi, Tiền lương
  'Thu chi và kiểm két': 'Cash book and till count',
  'Thu chi': 'Cash book',
  'Sổ quỹ tiền mặt theo ngày, phiếu thu chi khác, kiểm két cuối ngày.': 'Daily cash book, other income and expenses, end-of-day till count.',
  'Sổ quỹ tiền mặt': 'Cash book',
  'Tiền mặt của phiếu thu học phí và phiếu hoàn phí tự vào sổ. Tồn đầu lấy từ lần kiểm két trước, cộng thu, trừ chi ra tồn cuối dự kiến. Dòng dưới cùng là tiền chuyển khoản trong ngày để đối chiếu sao kê.':
    'Cash from tuition receipts and refunds is recorded automatically. Opening balance comes from the last till count; add income, subtract expenses to get the expected closing balance. The bottom line shows the day\'s transfers to match against your bank statement.',
  'Chọn ngày': 'Pick a day',
  'Mặc định là hôm nay. Chọn ngày khác để xem lại sổ quỹ và phiếu thu chi của ngày đó.':
    'Today by default. Pick another day to review its cash book and entries.',
  'Phiếu thu, phiếu chi khác': 'Other income and expenses',
  'Ghi các khoản ngoài học phí: bán đồng phục, tiền chợ cho bếp, mặt bằng, điện nước, đồ dùng học liệu, ứng lương. Chi nhóm Thực phẩm được báo cáo đem so với tiền ăn đã thu.':
    'Record anything besides tuition: uniform sales, groceries for the kitchen, rent, utilities, learning materials, salary advances. Spending in the Food group is compared with meal fees collected in the reports.',
  'Kiểm két cuối ngày': 'End-of-day till count',
  'Đếm tiền mặt thật trong két và nhập vào, phần mềm báo khớp, thừa hay thiếu so với sổ. Số đếm được là tồn đầu của ngày hôm sau.':
    'Count the actual cash in the till and enter it; the software shows whether it matches, is over or short against the book. The counted amount becomes the next day\'s opening balance.',
  'Phiếu thu chi trong ngày': 'Today\'s entries',
  'Các phiếu đã ghi trong ngày, có người ghi và cách trả. Ghi nhầm thì xóa và ghi lại.':
    'Entries recorded for the day, with who recorded them and the payment method. Delete and re-enter a mistake.',
  'Tiền lương': 'Payroll',
  'Lương cứng chia theo ngày, thưởng, phạt, tạm ứng, chốt kỳ lương.': 'Base salary prorated by day, bonuses, penalties, advances, closing a pay period.',
  'Tiền lương từng người': 'Pay per person',
  'Còn nhận = lương cứng + thưởng − phạt − tạm ứng. Lương cứng khai ở hồ sơ nhân sự và tự chia theo số ngày của kỳ. Giáo viên, nhà bếp chỉ thấy lương của mình.':
    'Net pay = base salary + bonuses − penalties − advances. Base salary is set in the staff record and prorated by the days in the period. Teachers and kitchen staff only see their own pay.',
  'Chọn kỳ': 'Pick a period',
  'Chọn tháng này, tháng trước hoặc khoảng ngày tùy ý để xem lương.': 'Choose this month, last month or any date range to see payroll.',
  'Điều chỉnh, in, xuất Excel': 'Adjust, print, export',
  'Quản lý ghi thưởng, phạt, tạm ứng cho từng người. In bảng hoặc tải Excel để trả lương. Cuối kỳ chủ bấm Chốt kỳ: các khoản lương trong kỳ không sửa được nữa, muốn sửa phải mở chốt có lý do.':
    'Managers record bonuses, penalties and advances per person. Print the table or download Excel to pay staff. At period end the owner clicks Close period: pay items in the period are locked; reopening requires a reason.',
  'Khoản điều chỉnh trong kỳ': 'Adjustments this period',
  'Danh sách thưởng, phạt, tạm ứng đã ghi, có ngày và người ghi. Xóa được khi kỳ chưa chốt.':
    'Bonuses, penalties and advances recorded, with date and who recorded them. Can be deleted while the period is open.',
  // Tour: Báo cáo
  'Báo cáo': 'Reports',
  'Thực thu, chuyên cần, suất ăn, đón muộn, công nợ; in và xuất Excel.': 'Collections, attendance, meals, late pickups and balances; print and export to Excel.',
  'Chọn kỳ báo cáo': 'Choose the report period',
  'Hôm nay, tuần này, tháng này, tháng trước hoặc khoảng ngày tùy ý.': 'Today, this week, this month, last month or any date range.',
  'Số liệu chính': 'Key figures',
  'Đã thu, trẻ đang học, chuyên cần, công nợ hiện tại. Bên dưới là thực thu theo ngày, sĩ số và chuyên cần theo lớp, suất ăn và chi phí thực phẩm.':
    'Collected, enrolled children, attendance rate and current balances. Below are daily collections, class size and attendance by class, meals and food cost.',
  'In và xuất Excel': 'Print and export to Excel',
  'In báo cáo hoặc tải file Excel để lưu trữ, gửi kế toán.': 'Print the report or download an Excel file to keep or send to your accountant.',
  // Hành trình
  'Hướng dẫn đầy đủ': 'Complete walkthrough',
  'Đi lần lượt qua các màn chính, từ cài đặt trường, mở lớp, nhập hồ sơ trẻ tới điểm danh, suất ăn, học phí và báo cáo.':
    'Goes through the main screens in order: setting up your school, opening classes, adding children, then attendance, meals, fees and reports.',
  'Tổng quan': 'Overview',
  'Tiếp: {screen} →': 'Next: {screen} →',
  'Màn {screen}/{screens} · Bước {current}/{total}': 'Screen {screen}/{screens} · Step {current}/{total}',
  'Bỏ qua': 'Skip',
  'Dừng hướng dẫn': 'Stop the guide',
  'Xem toàn bộ từ đầu': 'Start from the beginning',
  'Tiếp tục từ chỗ dừng': 'Continue where you left off',
  'Đang dừng ở: {screen}': 'Stopped at: {screen}',
  'Từ màn này đến hết': 'From this screen to the end',
  'Chỉ màn này': 'This screen only',
  'Hướng dẫn theo từng màn': 'Guides by screen',
  'Xem lại một màn riêng lẻ.': 'Replay a single screen.',
  'Chạy liền mạch qua {n} màn; màn tài khoản của bạn không dùng sẽ tự bỏ qua.': 'Runs through {n} screens in one go; screens your account cannot use are skipped.',
};

export default en;
