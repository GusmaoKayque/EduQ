import type Database from 'better-sqlite3';
import type { SessionEntity, SessionRepository } from '../types.js';

interface SessionRow {
  id: string;
  token_hash: string;
  user_id: string;
  expires_at: number;
  created_at: number;
}

function mapRow(row: SessionRow): SessionEntity {
  return {
    id: row.id,
    tokenHash: row.token_hash,
    userId: row.user_id,
    expiresAt: row.expires_at,
    createdAt: row.created_at,
  };
}

export class SqliteSessionRepository implements SessionRepository {
  constructor(private readonly db: Database.Database) {}

  create(input: SessionEntity): void {
    this.db
      .prepare(
        `INSERT INTO sessions (id, token_hash, user_id, expires_at, created_at)
         VALUES (?, ?, ?, ?, ?)`
      )
      .run(input.id, input.tokenHash, input.userId, input.expiresAt, input.createdAt);
  }

  findValidByTokenHash(tokenHash: string, now = Date.now()): SessionEntity | null {
    const row = this.db
      .prepare('SELECT * FROM sessions WHERE token_hash = ? AND expires_at > ?')
      .get(tokenHash, now) as SessionRow | undefined;
    return row ? mapRow(row) : null;
  }

  deleteByTokenHash(tokenHash: string): void {
    this.db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
  }

  deleteAllForUser(userId: string): void {
    this.db.prepare('DELETE FROM sessions WHERE user_id = ?').run(userId);
  }

  purgeExpired(now = Date.now()): void {
    this.db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(now);
  }
}
