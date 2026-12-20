import crypto from 'node:crypto';
import type Database from 'better-sqlite3';

export type ErrorSource = 'frontend' | 'server';

export interface ErrorLogEntry {
  id: string;
  createdAt: number;
  source: ErrorSource;
  route: string;
  message: string;
  stack: string | null;
  userId: string | null;
  userAgent: string | null;
  resolved: boolean;
  resolvedAt: number | null;
  resolvedBy: string | null;
}

export interface GroupedErrorItem {
  groupKey: string;
  source: ErrorSource;
  message: string;
  count: number;
  unresolvedCount: number;
  firstSeenAt: number;
  lastSeenAt: number;
  sampleRoute: string;
  sampleStack: string | null;
  sampleUserAgent: string | null;
  sampleUserId: string | null;
}

const SECRET_PATTERNS: RegExp[] = [
  /(password|senha|token|secret|authorization|cookie|eduq_session|api[_-]?key)\s*[:=]\s*["']?[^"'\s,;]+/gi,
  /Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi,
];

export function sanitizeErrorText(raw: string | null | undefined, maxLen = 2000): string {
  if (!raw) return '';
  let text = String(raw).slice(0, maxLen);
  for (const rx of SECRET_PATTERNS) {
    text = text.replace(rx, '[REDACTED]');
  }
  return text;
}

export class SqliteErrorLogRepository {
  private readonly rateMap = new Map<string, { count: number; resetAt: number }>();

  constructor(private readonly db: Database.Database) {}

  canRecord(rateKey: string, maxPerMinute = 15): boolean {
    const now = Date.now();
    if (this.rateMap.size > 500) {
      for (const [k, v] of this.rateMap) {
        if (v.resetAt <= now) this.rateMap.delete(k);
      }
    }
    const bucket = this.rateMap.get(rateKey);
    if (!bucket || bucket.resetAt <= now) {
      this.rateMap.set(rateKey, { count: 1, resetAt: now + 60_000 });
      return true;
    }
    if (bucket.count >= maxPerMinute) return false;
    bucket.count += 1;
    return true;
  }

  record(input: {
    source: ErrorSource;
    route: string;
    message: string;
    stack?: string | null;
    userId?: string | null;
    userAgent?: string | null;
    rateKey?: string;
  }): boolean {
    const key = input.rateKey || `${input.source}:${input.route}:${input.message.slice(0, 80)}`;
    if (!this.canRecord(key)) return false;

    const cleanRoute = sanitizeErrorText(input.route.split('?')[0] || '/', 300);
    const cleanMsg = sanitizeErrorText(input.message || 'Erro desconhecido', 600);
    const cleanStack = input.stack ? sanitizeErrorText(input.stack, 3000) : null;
    const cleanUa = input.userAgent ? sanitizeErrorText(input.userAgent, 300) : null;

    this.db
      .prepare(
        `INSERT INTO error_log (id, created_at, source, route, message, stack, user_id, user_agent, resolved)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)`
      )
      .run(
        `err-${crypto.randomUUID()}`,
        Date.now(),
        input.source,
        cleanRoute,
        cleanMsg,
        cleanStack,
        input.userId ?? null,
        cleanUa
      );

    return true;
  }

  listGrouped(includeResolved = false): GroupedErrorItem[] {
    const where = includeResolved ? '' : 'WHERE resolved = 0';
    const rows = this.db
      .prepare(
        `SELECT source, message,
                COUNT(*) as count,
                SUM(CASE WHEN resolved = 0 THEN 1 ELSE 0 END) as unresolved_count,
                MIN(created_at) as first_seen_at,
                MAX(created_at) as last_seen_at
         FROM error_log
         ${where}
         GROUP BY source, message
         ORDER BY last_seen_at DESC
         LIMIT 100`
      )
      .all() as Array<{
      source: ErrorSource;
      message: string;
      count: number;
      unresolved_count: number;
      first_seen_at: number;
      last_seen_at: number;
    }>;

    const sampleStmt = this.db.prepare(
      `SELECT route, stack, user_agent, user_id
       FROM error_log
       WHERE source = ? AND message = ?
       ORDER BY created_at DESC LIMIT 1`
    );

    return rows.map((r) => {
      const sample = sampleStmt.get(r.source, r.message) as
        | { route: string; stack: string | null; user_agent: string | null; user_id: string | null }
        | undefined;
      return {
        groupKey: `${r.source}::${r.message}`,
        source: r.source,
        message: r.message,
        count: r.count,
        unresolvedCount: r.unresolved_count,
        firstSeenAt: r.first_seen_at,
        lastSeenAt: r.last_seen_at,
        sampleRoute: sample?.route || '/',
        sampleStack: sample?.stack || null,
        sampleUserAgent: sample?.user_agent || null,
        sampleUserId: sample?.user_id || null,
      };
    });
  }

  markGroupResolved(source: ErrorSource, message: string, resolvedBy: string): number {
    const info = this.db
      .prepare(
        `UPDATE error_log
         SET resolved = 1, resolved_at = ?, resolved_by = ?
         WHERE source = ? AND message = ? AND resolved = 0`
      )
      .run(Date.now(), resolvedBy, source, message);
    return info.changes;
  }
}
