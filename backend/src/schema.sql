CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS students (
  id SERIAL PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  roll_number VARCHAR(50) UNIQUE NOT NULL,
  attendance_pct NUMERIC(5,2) NOT NULL,
  study_hours_per_week NUMERIC(5,2) NOT NULL,
  previous_gpa NUMERIC(4,2) NOT NULL,
  assignments_completed_pct NUMERIC(5,2) NOT NULL,
  final_score NUMERIC(5,2),
  created_by INT REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS predictions (
  id SERIAL PRIMARY KEY,
  student_id INT REFERENCES students(id) ON DELETE CASCADE,
  predicted_score NUMERIC(5,2) NOT NULL,
  risk_level VARCHAR(10) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_predictions_student ON predictions(student_id, created_at DESC);
