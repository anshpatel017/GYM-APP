-- DB_PROGRESS (gym-progress) schema

CREATE TABLE IF NOT EXISTS bodyweight (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  d TEXT NOT NULL,
  kg REAL NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_bodyweight_user_id ON bodyweight(user_id);
CREATE INDEX IF NOT EXISTS idx_bodyweight_user_date ON bodyweight(user_id, d);

CREATE TABLE IF NOT EXISTS measures (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  d TEXT NOT NULL,
  k TEXT NOT NULL,
  v REAL NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_measures_user_id ON measures(user_id);
CREATE INDEX IF NOT EXISTS idx_measures_user_date ON measures(user_id, d);

CREATE TABLE IF NOT EXISTS notes (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  x TEXT NOT NULL,
  d TEXT NOT NULL,
  k INTEGER NOT NULL,
  t TEXT NOT NULL,
  c TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_notes_user_id ON notes(user_id);
CREATE INDEX IF NOT EXISTS idx_notes_user_date ON notes(user_id, d);

CREATE TABLE IF NOT EXISTS attendance (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  checked_in_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_attendance_user_id ON attendance(user_id);
CREATE INDEX IF NOT EXISTS idx_attendance_user_checked_in ON attendance(user_id, checked_in_at);
