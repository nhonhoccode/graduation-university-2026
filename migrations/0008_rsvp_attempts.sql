-- Đếm lượt gửi trả lời thiệp để chặn lạm dụng. /api/rsvp trước đây không có trần nào: ai có một
-- mã thiệp hợp lệ (kể cả link được chuyển tiếp trong nhóm Zalo) đều có thể gửi lặp vô hạn, vừa
-- đốt hạn mức ghi D1 — kéo lưu bút chết theo vì dùng chung database — vừa làm ngập thông báo
-- Telegram tới mức bot bị 429 và thông báo lưu bút thật cũng rơi.
-- Chỉ lưu IP đã băm kèm salt, giống /api/feedback và admin_attempts.
CREATE TABLE rsvp_attempts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ip_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX rsvp_attempts_ip_time ON rsvp_attempts(ip_hash, created_at);
CREATE INDEX rsvp_attempts_time ON rsvp_attempts(created_at);
