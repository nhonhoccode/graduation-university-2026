ALTER TABLE visit_sessions ADD COLUMN entry_ip TEXT;
ALTER TABLE visit_sessions ADD COLUMN last_ip TEXT;
ALTER TABLE visit_sessions ADD COLUMN exit_ip TEXT;
ALTER TABLE visit_events ADD COLUMN ip_address TEXT;
CREATE INDEX visits_entry_ip ON visit_sessions(entry_ip, started_at);
CREATE INDEX visits_last_ip ON visit_sessions(last_ip, last_seen);
CREATE INDEX visit_departures ON visit_events(kind, created_at);
