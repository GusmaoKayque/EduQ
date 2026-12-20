import crypto from 'node:crypto';
import type Database from 'better-sqlite3';
import type { AuditLogRepository } from '../types.js';

export class SqliteAuditLogRepository implements AuditLogRepository {
  constructor(private readonly db: Database.Database) {}

  record(entry: {
    actorId: string | null;
    actorEmail: string | null;
    action: string;
    targetType?: string;
    targetId?: string;
    details?: Record<string, unknown>;
  }): void {
    this.db
      .prepare(
        `INSERT INTO audit_logs (id, actor_id, actor_email, action, target_type, target_id, details_json, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        `aud-${crypto.randomUUID()}`,
        entry.actorId,
        entry.actorEmail,
        entry.action,
        entry.targetType ?? null,
        entry.targetId ?? null,
        JSON.stringify(entry.details ?? {}),
        Date.now()
      );
  }
}
