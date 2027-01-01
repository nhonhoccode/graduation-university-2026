CREATE TABLE rsvp (
  token TEXT PRIMARY KEY,
  attending INTEGER NOT NULL CHECK (attending IN (0, 1)),
  guests INTEGER NOT NULL CHECK (guests BETWEEN 0 AND 5),
  note TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE feedback (
  id INTEGER PRIMARY KEY,
  token TEXT,
  name TEXT,
  message TEXT NOT NULL,
  ip_hash TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX feedback_ip_time ON feedback (ip_hash, created_at);
