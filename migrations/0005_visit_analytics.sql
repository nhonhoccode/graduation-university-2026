CREATE TABLE visit_sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id TEXT NOT NULL UNIQUE,
  visitor_id TEXT NOT NULL,
  token TEXT,
  guest_name TEXT,
  guest_call TEXT,
  ip_hash TEXT NOT NULL,
  started_at INTEGER NOT NULL DEFAULT (unixepoch()),
  last_seen INTEGER NOT NULL DEFAULT (unixepoch()),
  ended_at INTEGER,
  active_ms INTEGER NOT NULL DEFAULT 0,
  sequence INTEGER NOT NULL DEFAULT -1,
  state TEXT NOT NULL CHECK (state IN ('visible','hidden','ended')),
  screen TEXT NOT NULL,
  device TEXT NOT NULL,
  browser TEXT NOT NULL,
  country TEXT NOT NULL DEFAULT '',
  referrer TEXT NOT NULL DEFAULT ''
);
CREATE INDEX visits_started ON visit_sessions(started_at, id);
CREATE INDEX visits_guest ON visit_sessions(token, last_seen);
CREATE INDEX visits_rate ON visit_sessions(ip_hash, started_at);
CREATE INDEX visits_online ON visit_sessions(state, last_seen);

CREATE TABLE visit_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id TEXT NOT NULL REFERENCES visit_sessions(session_id) ON DELETE CASCADE,
  sequence INTEGER NOT NULL,
  kind TEXT NOT NULL,
  screen TEXT NOT NULL,
  page INTEGER,
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  UNIQUE (session_id, sequence)
);
CREATE INDEX visit_event_history ON visit_events(session_id, sequence);
