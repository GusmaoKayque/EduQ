import type Database from 'better-sqlite3';

export function runMigrations(db: Database.Database): void {
  // Ensure existing questions table from early dev matches updated status CHECK constraint
  const qTable = db
    .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'questions'")
    .get() as { sql?: string } | undefined;
  if (qTable?.sql && qTable.sql.includes("'published'")) {
    db.exec('DROP TABLE IF EXISTS questions;');
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'aluno' CHECK (role IN ('admin', 'editor', 'moderador', 'aluno')),
      password_hash TEXT NOT NULL,
      must_change_password INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
      plan TEXT NOT NULL DEFAULT 'Plano Gratuito',
      target_exam TEXT NOT NULL DEFAULT 'ainda-nao-sei',
      exam_date TEXT,
      daily_goal INTEGER NOT NULL DEFAULT 20,
      reminder_enabled INTEGER NOT NULL DEFAULT 1,
      reminder_time TEXT NOT NULL DEFAULT '19:30',
      show_timer INTEGER NOT NULL DEFAULT 1,
      font_size INTEGER NOT NULL DEFAULT 16,
      theme TEXT NOT NULL DEFAULT 'dark' CHECK (theme IN ('dark', 'light', 'auto')),
      default_correction_mode TEXT NOT NULL DEFAULT 'immediate' CHECK (default_correction_mode IN ('immediate', 'end')),
      remove_error_on_correct INTEGER NOT NULL DEFAULT 1,
      selected_specialties_json TEXT NOT NULL DEFAULT '["Clínica Médica","Pediatria","Ginecologia e Obstetrícia"]',
      has_completed_onboarding INTEGER NOT NULL DEFAULT 1,
      last_active_at INTEGER,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
    CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);

    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      token_hash TEXT NOT NULL UNIQUE,
      user_id TEXT NOT NULL,
      expires_at INTEGER NOT NULL,
      created_at INTEGER NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_sessions_token_hash ON sessions(token_hash);
    CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);

    CREATE TABLE IF NOT EXISTS questions (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL,
      specialty_id TEXT NOT NULL,
      specialty_name TEXT NOT NULL,
      subspecialty_id TEXT,
      subject_id TEXT,
      topic TEXT NOT NULL,
      difficulty TEXT CHECK (difficulty IN ('Fácil', 'Média', 'Difícil') OR difficulty IS NULL),
      board TEXT,
      year INTEGER,
      stem TEXT NOT NULL,
      image_url TEXT,
      image_alt TEXT,
      image_caption TEXT,
      options_json TEXT NOT NULL,
      correct_option_id TEXT NOT NULL,
      explanation TEXT NOT NULL DEFAULT '',
      alternative_explanations_json TEXT NOT NULL DEFAULT '{}',
      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'draft', 'inactive', 'review', 'archived')),
      origin TEXT NOT NULL DEFAULT 'manual',
      exams TEXT NOT NULL DEFAULT '[]',
      metadata_json TEXT NOT NULL DEFAULT '{}',
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS exams (
      slug TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      active INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    INSERT OR IGNORE INTO exams (slug, name, active, sort_order) VALUES ('revalida', 'Revalida', 1, 1);
    INSERT OR IGNORE INTO exams (slug, name, active, sort_order) VALUES ('enamed', 'ENAMED', 1, 2);

    CREATE INDEX IF NOT EXISTS idx_questions_specialty ON questions(specialty_id, specialty_name);
    CREATE INDEX IF NOT EXISTS idx_questions_status ON questions(status);
    CREATE INDEX IF NOT EXISTS idx_questions_board ON questions(board);
    CREATE INDEX IF NOT EXISTS idx_questions_difficulty ON questions(difficulty);

    CREATE TABLE IF NOT EXISTS user_answers (
      user_id TEXT NOT NULL,
      question_id TEXT NOT NULL,
      selected_letter TEXT NOT NULL,
      is_correct INTEGER NOT NULL,
      time_spent_seconds INTEGER NOT NULL DEFAULT 0,
      answered_at INTEGER NOT NULL,
      PRIMARY KEY (user_id, question_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_user_answers_user_time ON user_answers(user_id, answered_at);

    CREATE TABLE IF NOT EXISTS user_favorites (
      user_id TEXT NOT NULL,
      question_id TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      PRIMARY KEY (user_id, question_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS user_flagged (
      user_id TEXT NOT NULL,
      question_id TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      PRIMARY KEY (user_id, question_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS user_errors (
      user_id TEXT NOT NULL,
      question_id TEXT NOT NULL,
      added_at INTEGER NOT NULL,
      PRIMARY KEY (user_id, question_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS user_notes (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      question_id TEXT NOT NULL,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      updated_at INTEGER NOT NULL,
      UNIQUE (user_id, question_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS user_exam_results (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      config_json TEXT NOT NULL,
      question_ids_json TEXT NOT NULL,
      answers_json TEXT NOT NULL,
      elapsed_seconds INTEGER NOT NULL,
      finished_at INTEGER NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS question_reports (
      id TEXT PRIMARY KEY,
      question_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      reason TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'resolved', 'dismissed')),
      created_at INTEGER NOT NULL,
      resolved_at INTEGER,
      resolved_by TEXT,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      actor_id TEXT,
      actor_email TEXT,
      action TEXT NOT NULL,
      target_type TEXT,
      target_id TEXT,
      details_json TEXT NOT NULL DEFAULT '{}',
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS error_log (
      id TEXT PRIMARY KEY,
      created_at INTEGER NOT NULL,
      source TEXT NOT NULL CHECK (source IN ('frontend', 'server')),
      route TEXT NOT NULL,
      message TEXT NOT NULL,
      stack TEXT,
      user_id TEXT,
      user_agent TEXT,
      resolved INTEGER NOT NULL DEFAULT 0,
      resolved_at INTEGER,
      resolved_by TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_error_log_created ON error_log(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_error_log_resolved ON error_log(resolved, message);

    CREATE TABLE IF NOT EXISTS consent_log (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      tipo TEXT NOT NULL CHECK (tipo IN ('termos_privacidade', 'comunicados')),
      versao TEXT NOT NULL,
      aceito INTEGER NOT NULL CHECK (aceito IN (0, 1)),
      created_at_utc TEXT NOT NULL,
      created_at_ms INTEGER NOT NULL,
      ip_hash TEXT NOT NULL,
      user_agent TEXT,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_consent_log_user ON consent_log(user_id, created_at_ms DESC);
    CREATE INDEX IF NOT EXISTS idx_consent_log_lookup ON consent_log(user_id, tipo, versao, created_at_ms DESC);

    CREATE TABLE IF NOT EXISTS taxonomy_nodes (
      id TEXT PRIMARY KEY,
      parent_id TEXT,
      level TEXT NOT NULL CHECK (level IN ('area', 'specialty', 'subspecialty', 'subject')),
      slug TEXT NOT NULL,
      display_name TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      active INTEGER NOT NULL DEFAULT 1,
      merged_into_id TEXT,
      aliases TEXT NOT NULL DEFAULT '[]',
      created_at INTEGER NOT NULL DEFAULT 0,
      updated_at INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (parent_id) REFERENCES taxonomy_nodes(id) ON DELETE SET NULL,
      FOREIGN KEY (merged_into_id) REFERENCES taxonomy_nodes(id) ON DELETE SET NULL
    );

    CREATE INDEX IF NOT EXISTS idx_taxonomy_nodes_parent ON taxonomy_nodes(parent_id, sort_order);
    CREATE INDEX IF NOT EXISTS idx_taxonomy_nodes_level ON taxonomy_nodes(level, slug);
    CREATE INDEX IF NOT EXISTS idx_taxonomy_nodes_merged ON taxonomy_nodes(merged_into_id);

    CREATE TABLE IF NOT EXISTS specialty_area_map (
      specialty_node_id TEXT PRIMARY KEY,
      area_node_id TEXT NOT NULL,
      updated_at INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (specialty_node_id) REFERENCES taxonomy_nodes(id) ON DELETE CASCADE,
      FOREIGN KEY (area_node_id) REFERENCES taxonomy_nodes(id) ON DELETE RESTRICT
    );

    CREATE TABLE IF NOT EXISTS app_settings (
      key TEXT PRIMARY KEY,
      value_json TEXT NOT NULL,
      updated_at INTEGER NOT NULL DEFAULT 0
    );
  `);

  // Idempotent column migration for existing databases (preserves all 6,351 existing questions)
  const cols = db.prepare('PRAGMA table_info(questions)').all() as Array<{ name: string }>;
  if (!cols.some((c) => c.name === 'exams')) {
    db.exec("ALTER TABLE questions ADD COLUMN exams TEXT NOT NULL DEFAULT '[]';");
  }
  if (!cols.some((c) => c.name === 'taxonomy_node_id')) {
    db.exec('ALTER TABLE questions ADD COLUMN taxonomy_node_id TEXT;');
    db.exec('CREATE INDEX IF NOT EXISTS idx_questions_taxonomy_node ON questions(taxonomy_node_id);');
  }
}
