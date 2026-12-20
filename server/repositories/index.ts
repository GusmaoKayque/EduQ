import type Database from 'better-sqlite3';
import type { RepositoryRegistry } from './types.js';
import { SqliteUserRepository } from './sqlite/userRepository.js';
import { SqliteSessionRepository } from './sqlite/sessionRepository.js';
import { SqliteStudentDataRepository } from './sqlite/studentDataRepository.js';
import { SqliteQuestionRepository } from './sqlite/questionRepository.js';
import { SqliteTaxonomyRepository } from './sqlite/taxonomyRepository.js';
import { SqliteAnalyticsRepository } from './sqlite/analyticsRepository.js';
import { SqliteAuditLogRepository } from './sqlite/auditLogRepository.js';
import { SqliteConsentRepository } from './sqlite/consentRepository.js';
import { SqliteErrorLogRepository } from './sqlite/errorLogRepository.js';

export function createRepositories(db: Database.Database): RepositoryRegistry {
  const taxonomy = new SqliteTaxonomyRepository(db);
  if (!db.readonly) {
    taxonomy.syncFromQuestions();
  }
  return {
    users: new SqliteUserRepository(db),
    sessions: new SqliteSessionRepository(db),
    consents: new SqliteConsentRepository(db),
    studentData: new SqliteStudentDataRepository(db),
    questions: new SqliteQuestionRepository(db),
    taxonomy,
    analytics: new SqliteAnalyticsRepository(db),
    auditLogs: new SqliteAuditLogRepository(db),
    errorLogs: new SqliteErrorLogRepository(db),
  };
}

export * from './types.js';
export * from './sqlite/questionRepository.js';
export * from './sqlite/taxonomyRepository.js';
export * from './sqlite/analyticsRepository.js';
export * from './sqlite/errorLogRepository.js';
export { toPublicUser } from './sqlite/userRepository.js';
