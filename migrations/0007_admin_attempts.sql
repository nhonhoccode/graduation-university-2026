-- Đếm lần nhập sai mã quản lý để chặn dò mã. Chỉ lưu IP đã băm kèm salt, giống /api/feedback.
-- Mỗi lần đăng nhập đúng sẽ xoá sạch số lần sai của chính IP đó, nên anh không bị tự khoá.
CREATE TABLE admin_attempts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ip_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX admin_attempts_ip_time ON admin_attempts(ip_hash, created_at);
