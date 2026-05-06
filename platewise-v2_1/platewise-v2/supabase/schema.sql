-- ═══════════════════════════════════════════════
--  PlateWise — Supabase SQL Schema
--  Run this in: Supabase → SQL Editor → New Query
-- ═══════════════════════════════════════════════

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

DROP TABLE IF EXISTS sensor_sessions CASCADE;
DROP TABLE IF EXISTS waste_records    CASCADE;
DROP TABLE IF EXISTS meetings         CASCADE;
DROP TABLE IF EXISTS users            CASCADE;

CREATE TABLE users (
  id            UUID         PRIMARY KEY DEFAULT uuid_generate_v4(),
  username      VARCHAR(50)  UNIQUE NOT NULL,
  student_id    VARCHAR(20)  UNIQUE,
  full_name     VARCHAR(120) NOT NULL,
  email         VARCHAR(150) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role          VARCHAR(20)  NOT NULL DEFAULT 'student'
                  CHECK (role IN ('student','admin')),
  room_number   VARCHAR(20),
  qr_token      UUID         UNIQUE NOT NULL DEFAULT uuid_generate_v4(),
  is_active     BOOLEAN      NOT NULL DEFAULT true,
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE waste_records (
  id            UUID         PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id       UUID         NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  weight_grams  NUMERIC(8,2) NOT NULL CHECK (weight_grams >= 0),
  meal_type     VARCHAR(20)  NOT NULL DEFAULT 'unknown'
                  CHECK (meal_type IN ('breakfast','lunch','dinner','unknown')),
  recorded_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  sensor_id     VARCHAR(50),
  notes         TEXT
);

CREATE TABLE meetings (
  id            UUID         PRIMARY KEY DEFAULT uuid_generate_v4(),
  student_id    UUID         NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  scheduled_by  UUID         NOT NULL REFERENCES users(id),
  scheduled_at  TIMESTAMPTZ  NOT NULL,
  topic         VARCHAR(255) NOT NULL,
  location      VARCHAR(255) NOT NULL DEFAULT 'Warden''s Office',
  status        VARCHAR(20)  NOT NULL DEFAULT 'upcoming'
                  CHECK (status IN ('upcoming','completed','cancelled')),
  notes         TEXT,
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE sensor_sessions (
  id            UUID         PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id       UUID         REFERENCES users(id) ON DELETE SET NULL,
  sensor_id     VARCHAR(50)  NOT NULL,
  scanned_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  weighed_at    TIMESTAMPTZ,
  weight_grams  NUMERIC(8,2),
  status        VARCHAR(20)  NOT NULL DEFAULT 'scanned'
                  CHECK (status IN ('scanned','weighed','confirmed','expired')),
  expires_at    TIMESTAMPTZ  NOT NULL DEFAULT (NOW() + INTERVAL '5 minutes')
);

CREATE INDEX idx_waste_user_date  ON waste_records   (user_id, recorded_at DESC);
CREATE INDEX idx_meetings_student ON meetings        (student_id, scheduled_at);
CREATE INDEX idx_sensor_id        ON sensor_sessions (sensor_id, status);
CREATE INDEX idx_users_qr_token   ON users           (qr_token);

CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_users_updated_at
  BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trg_meetings_updated_at
  BEFORE UPDATE ON meetings FOR EACH ROW EXECUTE FUNCTION update_updated_at();

ALTER TABLE users            DISABLE ROW LEVEL SECURITY;
ALTER TABLE waste_records    DISABLE ROW LEVEL SECURITY;
ALTER TABLE meetings         DISABLE ROW LEVEL SECURITY;
ALTER TABLE sensor_sessions  DISABLE ROW LEVEL SECURITY;

-- ═══════════════════════════════════════════════
--  SEED DATA  (passwords: students=pass123, admin=admin123)
-- ═══════════════════════════════════════════════

INSERT INTO users (username, student_id, full_name, email, password_hash, role, room_number) VALUES
('admin',   NULL,        'Dr. R. Singh',  'admin@platewise.edu',  '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lIua', 'admin',   NULL),
('student', 'S2024001',  'Arjun Sharma',  'arjun@platewise.edu',  '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uivHVFZe2', 'student', 'A-204'),
('priya',   'S2024002',  'Priya Kapoor',  'priya@platewise.edu',  '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uivHVFZe2', 'student', 'B-110'),
('rahul',   'S2024003',  'Rahul Verma',   'rahul@platewise.edu',  '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uivHVFZe2', 'student', 'A-315'),
('neha',    'S2024004',  'Neha Joshi',    'neha@platewise.edu',   '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uivHVFZe2', 'student', 'C-201'),
('amit',    'S2024005',  'Amit Kumar',    'amit@platewise.edu',   '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uivHVFZe2', 'student', 'B-208'),
('sara',    'S2024006',  'Sara Khan',     'sara@platewise.edu',   '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uivHVFZe2', 'student', 'C-105'),
('vivek',   'S2024007',  'Vivek Patel',   'vivek@platewise.edu',  '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uivHVFZe2', 'student', 'A-112')
ON CONFLICT (username) DO NOTHING;

DO $$
DECLARE
  rec        RECORD;
  meals      TEXT[]    := ARRAY['breakfast','lunch','dinner'];
  hours      INTEGER[] := ARRAY[8,12,19];
  bases      INTEGER[] := ARRAY[140,75,265,105,320,90,180];
  i          INTEGER   := 0;
  d          INTEGER;
  m          INTEGER;
  grams      NUMERIC;
  rtime      TIMESTAMPTZ;
BEGIN
  FOR rec IN SELECT id FROM users WHERE role='student' ORDER BY username LOOP
    i := i + 1;
    FOR d IN 0..6 LOOP
      FOR m IN 1..3 LOOP
        grams := GREATEST(0, bases[i]/3.0 + (random()-0.5)*60);
        rtime := (NOW()-(d||' days')::INTERVAL)::DATE + (hours[m]||' hours')::INTERVAL + (floor(random()*30)||' minutes')::INTERVAL;
        INSERT INTO waste_records (user_id,weight_grams,meal_type,recorded_at,sensor_id)
        VALUES (rec.id, ROUND(grams,2), meals[m], rtime, 'SENSOR-01');
      END LOOP;
    END LOOP;
  END LOOP;
END $$;

DO $$
DECLARE
  a UUID; r UUID; am UUID; s UUID;
BEGIN
  SELECT id INTO a  FROM users WHERE username='admin';
  SELECT id INTO r  FROM users WHERE username='rahul';
  SELECT id INTO am FROM users WHERE username='amit';
  SELECT id INTO s  FROM users WHERE username='student';
  INSERT INTO meetings (student_id,scheduled_by,scheduled_at,topic,location) VALUES
  (r,  a, NOW()+INTERVAL '3 days'+INTERVAL '10 hours', 'High Waste Pattern Review', 'Warden''s Office'),
  (am, a, NOW()+INTERVAL '5 days'+INTERVAL '14 hours', 'Food Management Plan',      'Conference Room B'),
  (s,  a, NOW()+INTERVAL '7 days'+INTERVAL '11 hours', 'Monthly Check-in',          'Warden''s Office');
END $$;
