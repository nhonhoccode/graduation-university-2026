-- Các lời nhắn gửi khi trang còn hứa giữ riêng vẫn là riêng tư.
ALTER TABLE feedback ADD COLUMN is_public INTEGER NOT NULL DEFAULT 0 CHECK (is_public IN (0,1));
ALTER TABLE feedback ADD COLUMN is_hidden INTEGER NOT NULL DEFAULT 0 CHECK (is_hidden IN (0,1));
ALTER TABLE feedback ADD COLUMN request_id TEXT;
ALTER TABLE feedback ADD COLUMN telegram_status TEXT NOT NULL DEFAULT 'legacy' CHECK (telegram_status IN ('legacy','pending','sending','sent','failed'));
ALTER TABLE feedback ADD COLUMN telegram_attempts INTEGER NOT NULL DEFAULT 0;
ALTER TABLE feedback ADD COLUMN telegram_next_at TEXT;
ALTER TABLE feedback ADD COLUMN telegram_locked_until TEXT;
ALTER TABLE feedback ADD COLUMN telegram_error TEXT;
ALTER TABLE feedback ADD COLUMN telegram_sent_at TEXT;
ALTER TABLE feedback ADD COLUMN telegram_message_id INTEGER;
CREATE UNIQUE INDEX feedback_request_id ON feedback(request_id) WHERE request_id IS NOT NULL;
CREATE INDEX feedback_public_history ON feedback(id DESC) WHERE is_public=1 AND is_hidden=0;
CREATE INDEX feedback_telegram_queue ON feedback(telegram_status, telegram_next_at);
