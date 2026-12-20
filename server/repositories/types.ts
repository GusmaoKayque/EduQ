import type { ConsentLogEntry, ConsentType, UserConsentSummary } from '../../shared/legal.js';

export type UserRole = 'admin' | 'editor' | 'moderador' | 'aluno';
export type UserStatus = 'active' | 'suspended';
export type ThemeMode = 'dark' | 'light' | 'auto';
export type CorrectionMode = 'immediate' | 'end';

export interface UserEntity {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  passwordHash: string;
  mustChangePassword: boolean;
  status: UserStatus;
  plan: string;
  targetExam: string;
  examDate: string | null;
  dailyGoal: number;
  reminderEnabled: boolean;
  reminderTime: string;
  showTimer: boolean;
  fontSize: number;
  theme: ThemeMode;
  defaultCorrectionMode: CorrectionMode;
  removeErrorOnCorrect: boolean;
  selectedSpecialties: string[];
  hasCompletedOnboarding: boolean;
  lastActiveAt: number | null;
  createdAt: number;
  updatedAt: number;
}

export type PublicUser = Omit<UserEntity, 'passwordHash'> & Partial<UserConsentSummary>;

export interface CreateUserInput {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  passwordHash: string;
  mustChangePassword?: boolean;
  plan?: string;
  targetExam?: string;
  examDate?: string | null;
}

export interface UpsertAdminSeedInput {
  email: string;
  name: string;
  role: UserRole;
  passwordHash: string;
  mustChangePassword: boolean;
}

export interface UpdateUserPreferencesInput {
  name?: string;
  targetExam?: string;
  examDate?: string | null;
  dailyGoal?: number;
  reminderEnabled?: boolean;
  reminderTime?: string;
  showTimer?: boolean;
  fontSize?: number;
  theme?: ThemeMode;
  defaultCorrectionMode?: CorrectionMode;
  removeErrorOnCorrect?: boolean;
  selectedSpecialties?: string[];
  hasCompletedOnboarding?: boolean;
}

export interface SessionEntity {
  id: string;
  tokenHash: string;
  userId: string;
  expiresAt: number;
  createdAt: number;
}

export interface StudentAnswerRecord {
  questionId: string;
  selectedLetter: string;
  isCorrect: boolean;
  answeredAt: number;
  timeSpentSeconds: number;
}

export interface StudentNoteRecord {
  id: string;
  questionId: string;
  title: string;
  content: string;
  updatedAt: number;
}

export interface StudentStateSnapshot {
  answers: Record<string, StudentAnswerRecord>;
  favorites: string[];
  flagged: string[];
  errorIds: string[];
  notes: StudentNoteRecord[];
  lastExamResult: unknown | null;
}

export interface UserRepository {
  findByEmail(email: string): UserEntity | null;
  findById(id: string): UserEntity | null;
  create(input: CreateUserInput): UserEntity;
  upsertAdminSeed(input: UpsertAdminSeedInput): { user: UserEntity; created: boolean };
  updatePassword(userId: string, passwordHash: string, mustChangePassword: boolean): void;
  updatePreferences(userId: string, patch: UpdateUserPreferencesInput): UserEntity | null;
  touchLastActive(userId: string): void;
  listUsers(params?: { search?: string; role?: UserRole | 'all'; limit?: number; offset?: number }): {
    users: PublicUser[];
    total: number;
  };
  adminUpdateUser(
    userId: string,
    patch: { role?: UserRole; status?: UserStatus; plan?: string; mustChangePassword?: boolean }
  ): PublicUser | null;
  deleteAccountAndPersonalData(userId: string): boolean;
}

export interface RecordConsentInput {
  userId: string;
  tipo: ConsentType;
  versao: string;
  aceito: boolean;
  ipHash: string;
  userAgent: string | null;
  createdAtMs?: number;
}

export interface ConsentRepository {
  record(input: RecordConsentInput): ConsentLogEntry;
  listByUser(userId: string): ConsentLogEntry[];
  getSummaryForUser(userId: string, currentVersion: string): UserConsentSummary;
  isMarketingConsented(userId: string): boolean;
  listMarketingConsentedUserIds(): string[];
}

export interface SessionRepository {
  create(input: SessionEntity): void;
  findValidByTokenHash(tokenHash: string, now?: number): SessionEntity | null;
  deleteByTokenHash(tokenHash: string): void;
  deleteAllForUser(userId: string): void;
  purgeExpired(now?: number): void;
}

export interface StudentDataRepository {
  getSnapshot(userId: string): StudentStateSnapshot;
  getAllExamResults(userId: string): unknown[];
  upsertAnswer(userId: string, record: StudentAnswerRecord, removeErrorOnCorrect: boolean): void;
  toggleFavorite(userId: string, questionId: string): boolean;
  toggleFlagged(userId: string, questionId: string): boolean;
  addError(userId: string, questionId: string): void;
  removeError(userId: string, questionId: string): void;
  upsertNote(userId: string, note: { id: string; questionId: string; title: string; content: string }): StudentNoteRecord;
  deleteNote(userId: string, noteId: string): void;
  saveExamResult(
    userId: string,
    result: {
      id: string;
      config: unknown;
      questionIds: string[];
      answers: Record<string, string>;
      elapsedSeconds: number;
      finishedAt: number;
    }
  ): void;
}

import type { QuestionRepository } from './sqlite/questionRepository.js';
import type { SqliteAnalyticsRepository } from './sqlite/analyticsRepository.js';
import type { SqliteErrorLogRepository } from './sqlite/errorLogRepository.js';
import type { SqliteTaxonomyRepository } from './sqlite/taxonomyRepository.js';

export interface AuditLogRepository {
  record(entry: {
    actorId: string | null;
    actorEmail: string | null;
    action: string;
    targetType?: string;
    targetId?: string;
    details?: Record<string, unknown>;
  }): void;
}

export interface RepositoryRegistry {
  users: UserRepository;
  sessions: SessionRepository;
  consents: ConsentRepository;
  studentData: StudentDataRepository;
  questions: QuestionRepository;
  taxonomy: SqliteTaxonomyRepository;
  analytics: SqliteAnalyticsRepository;
  auditLogs: AuditLogRepository;
  errorLogs: SqliteErrorLogRepository;
}
