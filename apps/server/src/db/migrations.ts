// SPDX-License-Identifier: GPL-3.0-or-later
// Migration chỉ THÊM MỚI, không sửa migration đã phát hành. Thời gian lưu mili-giây UTC.
// Bảng nghiệp vụ mầm non ở 0002, xem docs/02-dac-ta.md mục 13.

export interface Migration {
  name: string;
  sql: string;
}

export const MIGRATIONS: Migration[] = [
  {
    name: '0001_init',
    sql: `
CREATE TABLE app_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE settings (key TEXT PRIMARY KEY, value_json TEXT NOT NULL, updated_at INTEGER NOT NULL);

CREATE TABLE users (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL UNIQUE COLLATE NOCASE,
  full_name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('owner','manager','office','cashier','teacher','kitchen')),
  branch_id TEXT,
  active INTEGER NOT NULL DEFAULT 1,
  last_login_at INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  csrf TEXT NOT NULL,
  ip TEXT,
  user_agent TEXT,
  created_at INTEGER NOT NULL,
  last_seen_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX idx_sessions_user ON sessions(user_id);

CREATE TABLE audit_log (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  action TEXT NOT NULL,
  entity_type TEXT,
  entity_id TEXT,
  meta_json TEXT,
  ip TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX idx_audit_time ON audit_log(created_at);
`,
  },
  {
    // Lõi mầm non + nhân sự, lương, thu chi giữ từ khuôn (docs/02-dac-ta.md mục 13)
    name: '0002_preschool_core',
    sql: `
CREATE TABLE branches (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  address TEXT NOT NULL DEFAULT '',
  active INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL
);

CREATE TABLE rooms (
  id TEXT PRIMARY KEY,
  branch_id TEXT NOT NULL REFERENCES branches(id),
  name TEXT NOT NULL,
  capacity INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL
);

CREATE TABLE school_years (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  from_day TEXT NOT NULL,
  to_day TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL
);

-- Phụ phí: đồ dùng, ngoại khóa, xe đưa đón
CREATE TABLE services (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('supply','extra','bus','other')),
  amount INTEGER NOT NULL,
  cycle TEXT NOT NULL DEFAULT 'month' CHECK (cycle IN ('month','once')),
  apply_all INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE staff (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  user_id TEXT REFERENCES users(id),
  is_teacher INTEGER NOT NULL DEFAULT 1,
  sort INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE staff_salaries (
  staff_id TEXT NOT NULL REFERENCES staff(id),
  from_day TEXT NOT NULL,
  amount INTEGER NOT NULL,
  created_by TEXT,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (staff_id, from_day)
);

CREATE TABLE classes (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE COLLATE NOCASE,
  name TEXT NOT NULL,
  school_year_id TEXT NOT NULL REFERENCES school_years(id),
  branch_id TEXT NOT NULL REFERENCES branches(id),
  room_id TEXT REFERENCES rooms(id),
  age_group TEXT NOT NULL CHECK (age_group IN ('nursery','small','medium','large')),
  teacher_id TEXT REFERENCES staff(id),
  assistant_id TEXT REFERENCES staff(id),
  capacity INTEGER NOT NULL,
  tuition INTEGER NOT NULL,
  meal_price INTEGER NOT NULL,
  active INTEGER NOT NULL DEFAULT 1,
  note TEXT NOT NULL DEFAULT '',
  created_by TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX idx_classes_branch ON classes(branch_id, active);

CREATE TABLE children (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  nickname TEXT NOT NULL DEFAULT '',
  gender TEXT NOT NULL CHECK (gender IN ('m','f')),
  birth_day TEXT NOT NULL,
  branch_id TEXT REFERENCES branches(id),
  address TEXT NOT NULL DEFAULT '',
  allergies_json TEXT NOT NULL DEFAULT '[]',
  allergy_note TEXT NOT NULL DEFAULT '',
  health_note TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  photo TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','active','reserved','withdrawn','graduated')),
  end_day TEXT,
  end_reason TEXT,
  search_text TEXT NOT NULL DEFAULT '',
  created_by TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX idx_children_branch ON children(branch_id, status);

-- Phụ huynh và người được ủy quyền đón
CREATE TABLE guardians (
  id TEXT PRIMARY KEY,
  child_id TEXT NOT NULL REFERENCES children(id),
  name TEXT NOT NULL,
  relation TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  is_primary INTEGER NOT NULL DEFAULT 0,
  can_pickup INTEGER NOT NULL DEFAULT 1,
  id_note TEXT NOT NULL DEFAULT '',
  valid_until TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  photo TEXT,
  active INTEGER NOT NULL DEFAULT 1,
  created_by TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX idx_guardians_child ON guardians(child_id);

-- Trẻ thuộc lớp nào từ ngày nào (chuyển lớp = đóng dòng cũ, mở dòng mới)
CREATE TABLE class_members (
  id TEXT PRIMARY KEY,
  child_id TEXT NOT NULL REFERENCES children(id),
  class_id TEXT NOT NULL REFERENCES classes(id),
  from_day TEXT NOT NULL,
  to_day TEXT,
  end_reason TEXT,
  created_by TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX idx_members_class ON class_members(class_id, to_day);
CREATE INDEX idx_members_child ON class_members(child_id);

-- Bảo lưu
CREATE TABLE child_pauses (
  id TEXT PRIMARY KEY,
  child_id TEXT NOT NULL REFERENCES children(id),
  from_day TEXT NOT NULL,
  until_day TEXT NOT NULL,
  reason TEXT NOT NULL,
  created_by TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX idx_pauses_child ON child_pauses(child_id);

-- Báo nghỉ (phụ huynh báo qua điện thoại, tin nhắn…); giờ báo theo múi giờ trường để xét giờ chốt suất ăn
CREATE TABLE leaves (
  id TEXT PRIMARY KEY,
  child_id TEXT NOT NULL REFERENCES children(id),
  from_day TEXT NOT NULL,
  to_day TEXT NOT NULL,
  reason TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT '',
  reported_at INTEGER NOT NULL,
  reported_day TEXT NOT NULL,
  reported_min INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','void')),
  created_by TEXT,
  voided_by TEXT,
  voided_at INTEGER,
  void_reason TEXT
);
CREATE INDEX idx_leaves_child ON leaves(child_id, from_day);

-- Điểm danh ngày: đến, về, người đón
CREATE TABLE attendance (
  id TEXT PRIMARY KEY,
  child_id TEXT NOT NULL REFERENCES children(id),
  class_id TEXT REFERENCES classes(id),
  day TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('present','absent')),
  check_in_at INTEGER,
  check_in_by TEXT,
  brought_by TEXT NOT NULL DEFAULT '',
  in_note TEXT NOT NULL DEFAULT '',
  check_out_at INTEGER,
  check_out_by TEXT,
  guardian_id TEXT REFERENCES guardians(id),
  pickup_name TEXT,
  pickup_relation TEXT,
  late_minutes INTEGER NOT NULL DEFAULT 0,
  out_note TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  UNIQUE (child_id, day)
);
CREATE INDEX idx_att_day ON attendance(day, class_id);

-- Sổ liên lạc / nhận xét ngày
CREATE TABLE daily_notes (
  id TEXT PRIMARY KEY,
  child_id TEXT NOT NULL REFERENCES children(id),
  day TEXT NOT NULL,
  meal TEXT NOT NULL DEFAULT '',
  nap TEXT NOT NULL DEFAULT '',
  hygiene TEXT NOT NULL DEFAULT '',
  activity TEXT NOT NULL DEFAULT '',
  comment TEXT NOT NULL DEFAULT '',
  updated_by TEXT,
  updated_at INTEGER NOT NULL,
  UNIQUE (child_id, day)
);

-- Cân nặng (gam), chiều cao (mm)
CREATE TABLE health_records (
  id TEXT PRIMARY KEY,
  child_id TEXT NOT NULL REFERENCES children(id),
  day TEXT NOT NULL,
  weight_g INTEGER,
  height_mm INTEGER,
  note TEXT NOT NULL DEFAULT '',
  created_by TEXT,
  created_at INTEGER NOT NULL,
  deleted_at INTEGER
);
CREATE INDEX idx_health_child ON health_records(child_id, day);

CREATE TABLE incidents (
  id TEXT PRIMARY KEY,
  child_id TEXT NOT NULL REFERENCES children(id),
  day TEXT NOT NULL,
  time TEXT NOT NULL,
  kind TEXT NOT NULL,
  description TEXT NOT NULL,
  action TEXT NOT NULL DEFAULT '',
  parent_informed INTEGER NOT NULL DEFAULT 0,
  created_by TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX idx_incidents_day ON incidents(day);

-- Thực đơn: món theo ngày, bữa; nhãn chất gây dị ứng
CREATE TABLE menu_items (
  id TEXT PRIMARY KEY,
  branch_id TEXT REFERENCES branches(id),
  day TEXT NOT NULL,
  slot TEXT NOT NULL CHECK (slot IN ('breakfast','lunch','snack')),
  dish TEXT NOT NULL,
  allergens_json TEXT NOT NULL DEFAULT '[]',
  sort INTEGER NOT NULL DEFAULT 0,
  created_by TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX idx_menu_day ON menu_items(day);

-- Trẻ đăng ký phụ phí (xe, ngoại khóa)
CREATE TABLE child_services (
  id TEXT PRIMARY KEY,
  child_id TEXT NOT NULL REFERENCES children(id),
  service_id TEXT NOT NULL REFERENCES services(id),
  from_period TEXT NOT NULL,
  to_period TEXT NOT NULL DEFAULT '',
  created_by TEXT,
  created_at INTEGER NOT NULL,
  deleted_at INTEGER
);
CREATE INDEX idx_child_services ON child_services(child_id);

-- Miễn giảm học phí
CREATE TABLE child_discounts (
  id TEXT PRIMARY KEY,
  child_id TEXT NOT NULL REFERENCES children(id),
  kind TEXT NOT NULL CHECK (kind IN ('percent','amount')),
  value INTEGER NOT NULL,
  reason TEXT NOT NULL,
  from_period TEXT NOT NULL,
  to_period TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','void')),
  created_by TEXT,
  created_at INTEGER NOT NULL,
  voided_by TEXT,
  voided_at INTEGER,
  void_reason TEXT
);
CREATE INDEX idx_discounts_child ON child_discounts(child_id);

-- Khoản phải thu. net = amount - discount (âm với khoản hoàn / ghi có). days_json: ngày học đã tính (học phí, tiền ăn)
CREATE TABLE fee_charges (
  id TEXT PRIMARY KEY,
  child_id TEXT NOT NULL REFERENCES children(id),
  class_id TEXT REFERENCES classes(id),
  kind TEXT NOT NULL CHECK (kind IN ('tuition','meal','service','late','meal_refund','tuition_refund','adjust','credit')),
  period TEXT,
  qty INTEGER NOT NULL DEFAULT 0,
  unit_price INTEGER NOT NULL DEFAULT 0,
  amount INTEGER NOT NULL,
  discount INTEGER NOT NULL DEFAULT 0,
  discount_reason TEXT NOT NULL DEFAULT '',
  net INTEGER NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  days_json TEXT NOT NULL DEFAULT '[]',
  ref_type TEXT,
  ref_id TEXT,
  day TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','void')),
  created_by TEXT,
  created_at INTEGER NOT NULL,
  voided_by TEXT,
  voided_at INTEGER,
  void_reason TEXT
);
CREATE INDEX idx_charges_child ON fee_charges(child_id, status);
CREATE INDEX idx_charges_period ON fee_charges(period, kind);
-- BR-17: không lập trùng một khoản theo kỳ (học phí / tiền ăn theo lượt xếp lớp, phụ phí theo khoản, hoàn theo khoản gốc)
CREATE UNIQUE INDEX idx_charges_unique ON fee_charges(child_id, period, kind, ref_id) WHERE status = 'open' AND ref_id IS NOT NULL AND kind IN ('tuition','meal','service','meal_refund','tuition_refund','credit');
CREATE UNIQUE INDEX idx_charges_late ON fee_charges(ref_id) WHERE status = 'open' AND kind = 'late';

CREATE TABLE fee_payments (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  child_id TEXT NOT NULL REFERENCES children(id),
  kind TEXT NOT NULL CHECK (kind IN ('receipt','refund')),
  day TEXT NOT NULL,
  method TEXT NOT NULL CHECK (method IN ('cash','transfer','card')),
  amount INTEGER NOT NULL CHECK (amount > 0),
  note TEXT NOT NULL DEFAULT '',
  client_key TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'done' CHECK (status IN ('done','void')),
  created_by TEXT,
  created_at INTEGER NOT NULL,
  voided_by TEXT,
  voided_at INTEGER,
  void_reason TEXT
);
CREATE INDEX idx_payments_child ON fee_payments(child_id);
CREATE INDEX idx_payments_day ON fee_payments(day);

CREATE TABLE cash_entries (
  id TEXT PRIMARY KEY,
  day TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('in','out')),
  category TEXT NOT NULL,
  amount INTEGER NOT NULL,
  method TEXT NOT NULL DEFAULT 'cash' CHECK (method IN ('cash','transfer','card')),
  note TEXT NOT NULL DEFAULT '',
  created_by TEXT,
  created_at INTEGER NOT NULL,
  deleted_by TEXT,
  deleted_at INTEGER
);
CREATE INDEX idx_cash_entries_day ON cash_entries(day);

CREATE TABLE cash_counts (
  day TEXT PRIMARY KEY,
  counted INTEGER NOT NULL,
  expected INTEGER NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  created_by TEXT,
  created_at INTEGER NOT NULL
);

CREATE TABLE payroll_items (
  id TEXT PRIMARY KEY,
  staff_id TEXT NOT NULL REFERENCES staff(id),
  day TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('bonus','penalty','advance','salary')),
  amount INTEGER NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  created_by TEXT,
  created_at INTEGER NOT NULL,
  deleted_at INTEGER
);
CREATE INDEX idx_payroll_items_day ON payroll_items(day);

CREATE TABLE payroll_periods (
  id TEXT PRIMARY KEY,
  from_day TEXT NOT NULL,
  to_day TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'closed' CHECK (status IN ('closed','reopened')),
  closed_by TEXT,
  closed_at INTEGER NOT NULL,
  reopened_by TEXT,
  reopened_at INTEGER,
  reopen_reason TEXT
);
`,
  },
];
