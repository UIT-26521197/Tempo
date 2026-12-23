PRAGMA foreign_keys = ON;
PRAGMA journal_mode = WAL;
PRAGMA synchronous = FULL;
CREATE TABLE IF NOT EXISTS timers (
 id TEXT PRIMARY KEY, name TEXT NOT NULL, color TEXT NOT NULL,
 target_seconds INTEGER NOT NULL CHECK(target_seconds>0),
 remaining_seconds INTEGER NOT NULL CHECK(remaining_seconds>=0 AND remaining_seconds<=target_seconds),
 repeat_mode TEXT NOT NULL CHECK(repeat_mode IN ('none','weekly')),
 reset_day_of_week INTEGER CHECK(reset_day_of_week BETWEEN 0 AND 6),
 last_reset_at TEXT, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
 id TEXT PRIMARY KEY, timer_id TEXT NOT NULL REFERENCES timers(id) ON DELETE CASCADE,
 started_at TEXT NOT NULL, ended_at TEXT NOT NULL, duration_seconds INTEGER NOT NULL CHECK(duration_seconds>=0)
);
CREATE INDEX IF NOT EXISTS sessions_timer_date ON sessions(timer_id,started_at);
CREATE TABLE IF NOT EXISTS active_session (
 singleton INTEGER PRIMARY KEY CHECK(singleton=1), id TEXT NOT NULL,
 timer_id TEXT NOT NULL REFERENCES timers(id) ON DELETE CASCADE,
 started_at TEXT NOT NULL, duration_seconds INTEGER NOT NULL
);
PRAGMA user_version = 1;
