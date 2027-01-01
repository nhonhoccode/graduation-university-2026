-- Danh sách được quản lý từ trang riêng, mỗi thiệp có một mã ngẫu nhiên.
CREATE TABLE invitations (
  token TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  call TEXT NOT NULL DEFAULT 'bạn',
  self TEXT NOT NULL DEFAULT 'mình',
  guest_group TEXT NOT NULL DEFAULT 'friend' CHECK (guest_group IN ('friend', 'teacher', 'family')),
  note TEXT NOT NULL DEFAULT '',
  letter TEXT NOT NULL DEFAULT '',
  fast_invite INTEGER NOT NULL DEFAULT 0 CHECK (fast_invite IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
