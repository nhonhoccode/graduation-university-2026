-- Cho phép khách không chọn đi/không đi mà chỉ gửi lời nhắn: attending NULL.
-- SQLite không đổi được NOT NULL tại chỗ nên dựng lại bảng.
CREATE TABLE rsvp_moi (
  token TEXT PRIMARY KEY,
  attending INTEGER CHECK (attending IN (0, 1)),
  guests INTEGER NOT NULL CHECK (guests BETWEEN 0 AND 5),
  note TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
INSERT INTO rsvp_moi (token, attending, guests, note, updated_at) SELECT token, attending, guests, note, updated_at FROM rsvp;
DROP TABLE rsvp;
ALTER TABLE rsvp_moi RENAME TO rsvp;
