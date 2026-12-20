import crypto from 'node:crypto';
import type Database from 'better-sqlite3';
import type {
  CreateUserInput,
  PublicUser,
  UpdateUserPreferencesInput,
  UpsertAdminSeedInput,
  UserEntity,
  UserRepository,
  UserRole,
  UserStatus,
} from '../types.js';

interface UserRow {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  password_hash: string;
  must_change_password: number;
  status: UserStatus;
  plan: string;
  target_exam: string;
  exam_date: string | null;
  daily_goal: number;
  reminder_enabled: number;
  reminder_time: string;
  show_timer: number;
  font_size: number;
  theme: 'dark' | 'light' | 'auto';
  default_correction_mode: 'immediate' | 'end';
  remove_error_on_correct: number;
  selected_specialties_json: string;
  has_completed_onboarding: number;
  last_active_at: number | null;
  created_at: number;
  updated_at: number;
}

function mapRow(row: UserRow): UserEntity {
  let selectedSpecialties: string[] = [];
  try {
    const parsed = JSON.parse(row.selected_specialties_json);
    if (Array.isArray(parsed)) selectedSpecialties = parsed.map(String);
  } catch {
    selectedSpecialties = ['Clínica Médica', 'Pediatria', 'Ginecologia e Obstetrícia'];
  }

  return {
    id: row.id,
    email: row.email,
    name: row.name,
    role: row.role,
    passwordHash: row.password_hash,
    mustChangePassword: Boolean(row.must_change_password),
    status: row.status,
    plan: row.plan,
    targetExam: row.target_exam,
    examDate: row.exam_date,
    dailyGoal: row.daily_goal,
    reminderEnabled: Boolean(row.reminder_enabled),
    reminderTime: row.reminder_time,
    showTimer: Boolean(row.show_timer),
    fontSize: row.font_size,
    theme: row.theme,
    defaultCorrectionMode: row.default_correction_mode,
    removeErrorOnCorrect: Boolean(row.remove_error_on_correct),
    selectedSpecialties,
    hasCompletedOnboarding: Boolean(row.has_completed_onboarding),
    lastActiveAt: row.last_active_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function toPublicUser(user: UserEntity): PublicUser {
  const { passwordHash: _ignored, ...rest } = user;
  return rest;
}

export class SqliteUserRepository implements UserRepository {
  constructor(private readonly db: Database.Database) {}

  findByEmail(email: string): UserEntity | null {
    const normalized = email.trim().toLowerCase();
    const row = this.db
      .prepare('SELECT * FROM users WHERE email = ?')
      .get(normalized) as UserRow | undefined;
    return row ? mapRow(row) : null;
  }

  findById(id: string): UserEntity | null {
    const row = this.db
      .prepare('SELECT * FROM users WHERE id = ?')
      .get(id) as UserRow | undefined;
    return row ? mapRow(row) : null;
  }

  create(input: CreateUserInput): UserEntity {
    const now = Date.now();
    const normalizedEmail = input.email.trim().toLowerCase();
    this.db
      .prepare(
        `INSERT INTO users (
          id, email, name, role, password_hash, must_change_password,
          status, plan, target_exam, exam_date, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, 'active', ?, ?, ?, ?, ?)`
      )
      .run(
        input.id,
        normalizedEmail,
        input.name.trim(),
        input.role,
        input.passwordHash,
        input.mustChangePassword ? 1 : 0,
        input.plan || 'Plano Gratuito',
        input.targetExam || 'ainda-nao-sei',
        input.examDate ?? null,
        now,
        now
      );
    return this.findById(input.id)!;
  }

  upsertAdminSeed(input: UpsertAdminSeedInput): { user: UserEntity; created: boolean } {
    const normalizedEmail = input.email.trim().toLowerCase();
    const existing = this.findByEmail(normalizedEmail);
    const now = Date.now();

    if (existing) {
      this.db
        .prepare(
          `UPDATE users
           SET name = ?,
               role = ?,
               password_hash = ?,
               must_change_password = ?,
               status = 'active',
               plan = 'Administrador',
               updated_at = ?
           WHERE id = ?`
        )
        .run(
          input.name.trim(),
          input.role,
          input.passwordHash,
          input.mustChangePassword ? 1 : 0,
          now,
          existing.id
        );
      return { user: this.findById(existing.id)!, created: false };
    }

    const id = `usr-${crypto.randomUUID()}`;
    this.db
      .prepare(
        `INSERT INTO users (
          id, email, name, role, password_hash, must_change_password,
          status, plan, target_exam, exam_date, has_completed_onboarding,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, 'active', 'Administrador', 'ainda-nao-sei', NULL, 1, ?, ?)`
      )
      .run(
        id,
        normalizedEmail,
        input.name.trim(),
        input.role,
        input.passwordHash,
        input.mustChangePassword ? 1 : 0,
        now,
        now
      );
    return { user: this.findById(id)!, created: true };
  }

  updatePassword(userId: string, passwordHash: string, mustChangePassword: boolean): void {
    this.db
      .prepare(
        `UPDATE users
         SET password_hash = ?, must_change_password = ?, updated_at = ?
         WHERE id = ?`
      )
      .run(passwordHash, mustChangePassword ? 1 : 0, Date.now(), userId);
  }

  updatePreferences(userId: string, patch: UpdateUserPreferencesInput): UserEntity | null {
    const existing = this.findById(userId);
    if (!existing) return null;

    const now = Date.now();
    this.db
      .prepare(
        `UPDATE users SET
          name = ?,
          target_exam = ?,
          exam_date = ?,
          daily_goal = ?,
          reminder_enabled = ?,
          reminder_time = ?,
          show_timer = ?,
          font_size = ?,
          theme = ?,
          default_correction_mode = ?,
          remove_error_on_correct = ?,
          selected_specialties_json = ?,
          has_completed_onboarding = ?,
          updated_at = ?
         WHERE id = ?`
      )
      .run(
        patch.name !== undefined ? patch.name.trim() : existing.name,
        patch.targetExam !== undefined ? patch.targetExam.trim() : existing.targetExam,
        patch.examDate !== undefined ? patch.examDate : existing.examDate,
        patch.dailyGoal !== undefined ? patch.dailyGoal : existing.dailyGoal,
        (patch.reminderEnabled !== undefined ? patch.reminderEnabled : existing.reminderEnabled) ? 1 : 0,
        patch.reminderTime !== undefined ? patch.reminderTime : existing.reminderTime,
        (patch.showTimer !== undefined ? patch.showTimer : existing.showTimer) ? 1 : 0,
        patch.fontSize !== undefined ? patch.fontSize : existing.fontSize,
        patch.theme !== undefined ? patch.theme : existing.theme,
        patch.defaultCorrectionMode !== undefined ? patch.defaultCorrectionMode : existing.defaultCorrectionMode,
        (patch.removeErrorOnCorrect !== undefined ? patch.removeErrorOnCorrect : existing.removeErrorOnCorrect) ? 1 : 0,
        JSON.stringify(patch.selectedSpecialties ?? existing.selectedSpecialties),
        (patch.hasCompletedOnboarding !== undefined ? patch.hasCompletedOnboarding : existing.hasCompletedOnboarding) ? 1 : 0,
        now,
        userId
      );

    return this.findById(userId);
  }

  touchLastActive(userId: string): void {
    this.db
      .prepare('UPDATE users SET last_active_at = ? WHERE id = ?')
      .run(Date.now(), userId);
  }

  listUsers(params?: { search?: string; role?: UserRole | 'all'; limit?: number; offset?: number }): {
    users: PublicUser[];
    total: number;
  } {
    const clauses: string[] = [];
    const args: unknown[] = [];

    if (params?.search?.trim()) {
      const q = `%${params.search.trim().toLowerCase()}%`;
      clauses.push('(LOWER(name) LIKE ? OR LOWER(email) LIKE ?)');
      args.push(q, q);
    }
    if (params?.role && params.role !== 'all') {
      clauses.push('role = ?');
      args.push(params.role);
    }

    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const countRow = this.db
      .prepare(`SELECT COUNT(*) as total FROM users ${where}`)
      .get(...args) as { total: number };

    const limit = Math.min(200, Math.max(1, params?.limit ?? 50));
    const offset = Math.max(0, params?.offset ?? 0);

    const rows = this.db
      .prepare(`SELECT * FROM users ${where} ORDER BY created_at DESC LIMIT ? OFFSET ?`)
      .all(...args, limit, offset) as UserRow[];

    return {
      users: rows.map((r) => toPublicUser(mapRow(r))),
      total: countRow.total,
    };
  }

  adminUpdateUser(
    userId: string,
    patch: { role?: UserRole; status?: UserStatus; plan?: string; mustChangePassword?: boolean }
  ): PublicUser | null {
    const existing = this.findById(userId);
    if (!existing) return null;

    this.db
      .prepare(
        `UPDATE users SET
          role = ?,
          status = ?,
          plan = ?,
          must_change_password = ?,
          updated_at = ?
         WHERE id = ?`
      )
      .run(
        patch.role ?? existing.role,
        patch.status ?? existing.status,
        patch.plan ?? existing.plan,
        (patch.mustChangePassword ?? existing.mustChangePassword) ? 1 : 0,
        Date.now(),
        userId
      );

    return toPublicUser(this.findById(userId)!);
  }

  deleteAccountAndPersonalData(userId: string): boolean {
    const existing = this.findById(userId);
    if (!existing) return false;

    const tx = this.db.transaction(() => {
      this.db.prepare('DELETE FROM sessions WHERE user_id = ?').run(userId);
      this.db.prepare('DELETE FROM user_answers WHERE user_id = ?').run(userId);
      this.db.prepare('DELETE FROM user_favorites WHERE user_id = ?').run(userId);
      this.db.prepare('DELETE FROM user_flagged WHERE user_id = ?').run(userId);
      this.db.prepare('DELETE FROM user_errors WHERE user_id = ?').run(userId);
      this.db.prepare('DELETE FROM user_notes WHERE user_id = ?').run(userId);
      this.db.prepare('DELETE FROM user_exam_results WHERE user_id = ?').run(userId);
      this.db.prepare('DELETE FROM question_reports WHERE user_id = ?').run(userId);
      this.db.prepare('DELETE FROM consent_log WHERE user_id = ?').run(userId);
      this.db
        .prepare('UPDATE audit_logs SET actor_id = NULL, actor_email = NULL WHERE actor_id = ?')
        .run(userId);
      this.db
        .prepare("UPDATE audit_logs SET target_id = NULL, details_json = '{}' WHERE target_type = 'user' AND target_id = ?")
        .run(userId);
      this.db.prepare('UPDATE error_log SET user_id = NULL WHERE user_id = ?').run(userId);
      this.db.prepare('DELETE FROM users WHERE id = ?').run(userId);
    });
    tx();
    return true;
  }
}
