-- Chặn người cố tình dò hệ thống: đếm số lần gửi request hỏng, quá trần thì cấm IP một giờ.
--
-- Vì sao đếm request HỎNG chứ không đếm tổng số request: khách thật gần như không bao giờ nhận
-- 400/401/403/404. Chúng chỉ xuất hiện khi ai đó sửa tay nội dung gửi lên, đoán mã thiệp, hay thử
-- mã quản lý. Đếm tổng số request thì khách xem lâu cũng bị cấm oan.
--
-- IP lưu dạng BĂM, giống admin_attempts và feedback — không giữ IP thô ở bảng này.

CREATE TABLE abuse_strikes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ip_hash TEXT NOT NULL,
  kind TEXT NOT NULL,          -- đường dẫn + mã lỗi, để đọc lại biết họ dò cái gì
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX abuse_strikes_ip_time ON abuse_strikes (ip_hash, created_at);
CREATE INDEX abuse_strikes_time ON abuse_strikes (created_at);

CREATE TABLE ip_bans (
  ip_hash TEXT PRIMARY KEY,
  until INTEGER NOT NULL,      -- unixepoch hết hạn; tự mở, không cần ai gỡ tay
  ly_do TEXT NOT NULL DEFAULT '',
  so_lan INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX ip_bans_until ON ip_bans (until);
