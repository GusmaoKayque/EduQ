-- EduQ — Schema PostgreSQL para Supabase

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'aluno' CHECK (role IN ('admin', 'editor', 'moderador', 'aluno')),
  password_hash TEXT NOT NULL,
  must_change_password BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
  plan TEXT NOT NULL DEFAULT 'Plano Gratuito',
  target_exam TEXT NOT NULL DEFAULT 'ainda-nao-sei',
  exam_date TEXT,
  daily_goal INTEGER NOT NULL DEFAULT 20,
  reminder_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  reminder_time TEXT NOT NULL DEFAULT '19:30',
  show_timer BOOLEAN NOT NULL DEFAULT TRUE,
  font_size INTEGER NOT NULL DEFAULT 16,
  theme TEXT NOT NULL DEFAULT 'dark' CHECK (theme IN ('dark', 'light', 'auto')),
  default_correction_mode TEXT NOT NULL DEFAULT 'immediate' CHECK (default_correction_mode IN ('immediate', 'end')),
  remove_error_on_correct BOOLEAN NOT NULL DEFAULT TRUE,
  selected_specialties_json JSONB NOT NULL DEFAULT '["Clínica Médica","Pediatria","Ginecologia e Obstetrícia"]'::jsonb,
  has_completed_onboarding BOOLEAN NOT NULL DEFAULT TRUE,
  last_active_at BIGINT,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL UNIQUE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at BIGINT NOT NULL,
  created_at BIGINT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sessions_token_hash ON sessions(token_hash);
CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);

CREATE TABLE IF NOT EXISTS taxonomy_nodes (
  id TEXT PRIMARY KEY,
  parent_id TEXT REFERENCES taxonomy_nodes(id) ON DELETE SET NULL,
  level TEXT NOT NULL CHECK (level IN ('area', 'specialty', 'subspecialty', 'subject')),
  slug TEXT NOT NULL,
  display_name TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  merged_into_id TEXT REFERENCES taxonomy_nodes(id) ON DELETE SET NULL,
  aliases JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at BIGINT NOT NULL DEFAULT 0,
  updated_at BIGINT NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_taxonomy_nodes_parent ON taxonomy_nodes(parent_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_taxonomy_nodes_level ON taxonomy_nodes(level, slug);
CREATE INDEX IF NOT EXISTS idx_taxonomy_nodes_merged ON taxonomy_nodes(merged_into_id);

CREATE TABLE IF NOT EXISTS specialty_area_map (
  specialty_node_id TEXT PRIMARY KEY REFERENCES taxonomy_nodes(id) ON DELETE CASCADE,
  area_node_id TEXT NOT NULL REFERENCES taxonomy_nodes(id) ON DELETE RESTRICT,
  updated_at BIGINT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS exams (
  slug TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS questions (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL,
  specialty_id TEXT NOT NULL,
  specialty_name TEXT NOT NULL,
  subspecialty_id TEXT,
  subject_id TEXT,
  taxonomy_node_id TEXT,
  topic TEXT NOT NULL,
  difficulty TEXT CHECK (difficulty IN ('Fácil', 'Média', 'Difícil') OR difficulty IS NULL),
  board TEXT,
  year INTEGER,
  stem TEXT NOT NULL,
  image_url TEXT,
  image_alt TEXT,
  image_caption TEXT,
  options_json JSONB NOT NULL,
  correct_option_id TEXT NOT NULL,
  explanation TEXT NOT NULL DEFAULT '',
  alternative_explanations_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'draft', 'inactive', 'review', 'archived')),
  origin TEXT NOT NULL DEFAULT 'manual',
  exams JSONB NOT NULL DEFAULT '[]'::jsonb,
  metadata_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_questions_specialty ON questions(specialty_id, specialty_name);
CREATE INDEX IF NOT EXISTS idx_questions_status ON questions(status);
CREATE INDEX IF NOT EXISTS idx_questions_board ON questions(board);
CREATE INDEX IF NOT EXISTS idx_questions_difficulty ON questions(difficulty);
CREATE INDEX IF NOT EXISTS idx_questions_taxonomy_node ON questions(taxonomy_node_id);

CREATE TABLE IF NOT EXISTS user_answers (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  question_id TEXT NOT NULL,
  selected_letter TEXT NOT NULL,
  is_correct BOOLEAN NOT NULL,
  time_spent_seconds INTEGER NOT NULL DEFAULT 0,
  answered_at BIGINT NOT NULL,
  PRIMARY KEY (user_id, question_id)
);

CREATE INDEX IF NOT EXISTS idx_user_answers_user_time ON user_answers(user_id, answered_at);

CREATE TABLE IF NOT EXISTS user_favorites (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  question_id TEXT NOT NULL,
  created_at BIGINT NOT NULL,
  PRIMARY KEY (user_id, question_id)
);

CREATE TABLE IF NOT EXISTS user_flagged (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  question_id TEXT NOT NULL,
  created_at BIGINT NOT NULL,
  PRIMARY KEY (user_id, question_id)
);

CREATE TABLE IF NOT EXISTS user_errors (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  question_id TEXT NOT NULL,
  added_at BIGINT NOT NULL,
  PRIMARY KEY (user_id, question_id)
);

CREATE TABLE IF NOT EXISTS user_notes (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  question_id TEXT NOT NULL,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  updated_at BIGINT NOT NULL,
  UNIQUE (user_id, question_id)
);

CREATE TABLE IF NOT EXISTS user_exam_results (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  config_json JSONB NOT NULL,
  question_ids_json JSONB NOT NULL,
  answers_json JSONB NOT NULL,
  elapsed_seconds INTEGER NOT NULL,
  finished_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS question_reports (
  id TEXT PRIMARY KEY,
  question_id TEXT NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'resolved', 'dismissed')),
  created_at BIGINT NOT NULL,
  resolved_at BIGINT,
  resolved_by TEXT
);

CREATE TABLE IF NOT EXISTS consent_log (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  tipo TEXT NOT NULL CHECK (tipo IN ('termos_privacidade', 'comunicados')),
  versao TEXT NOT NULL,
  aceito BOOLEAN NOT NULL,
  created_at_utc TEXT NOT NULL,
  created_at_ms BIGINT NOT NULL,
  ip_hash TEXT NOT NULL,
  user_agent TEXT
);

CREATE INDEX IF NOT EXISTS idx_consent_log_user ON consent_log(user_id, created_at_ms DESC);

CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY,
  value_json JSONB NOT NULL,
  updated_at BIGINT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  actor_id TEXT,
  actor_email TEXT,
  action TEXT NOT NULL,
  target_type TEXT,
  target_id TEXT,
  details_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS error_log (
  id TEXT PRIMARY KEY,
  created_at BIGINT NOT NULL,
  source TEXT NOT NULL CHECK (source IN ('frontend', 'server')),
  route TEXT NOT NULL,
  message TEXT NOT NULL,
  stack TEXT,
  user_id TEXT,
  user_agent TEXT,
  resolved BOOLEAN NOT NULL DEFAULT FALSE,
  resolved_at BIGINT,
  resolved_by TEXT
);
