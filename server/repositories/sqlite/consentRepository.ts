import crypto from 'node:crypto';
import type Database from 'better-sqlite3';
import type { ConsentLogEntry, ConsentType, UserConsentSummary } from '../../../shared/legal.js';
import type { ConsentRepository, RecordConsentInput } from '../types.js';

interface ConsentRow {
  id: string;
  user_id: string;
  tipo: ConsentType;
  versao: string;
  aceito: number;
  created_at_utc: string;
  created_at_ms: number;
  ip_hash: string;
  user_agent: string | null;
}

function mapRow(row: ConsentRow): ConsentLogEntry {
  return {
    id: row.id,
    userId: row.user_id,
    tipo: row.tipo,
    versao: row.versao,
    aceito: Boolean(row.aceito),
    createdAtUtc: row.created_at_utc,
    createdAtMs: row.created_at_ms,
    ipHash: row.ip_hash,
    userAgent: row.user_agent,
  };
}

export class SqliteConsentRepository implements ConsentRepository {
  constructor(private readonly db: Database.Database) {}

  record(input: RecordConsentInput): ConsentLogEntry {
    const id = `cns-${crypto.randomUUID()}`;
    const createdAtMs = input.createdAtMs ?? Date.now();
    const createdAtUtc = new Date(createdAtMs).toISOString();
    const ua = input.userAgent ? input.userAgent.slice(0, 512) : null;

    this.db
      .prepare(
        `INSERT INTO consent_log (
          id, user_id, tipo, versao, aceito, created_at_utc, created_at_ms, ip_hash, user_agent
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        id,
        input.userId,
        input.tipo,
        input.versao,
        input.aceito ? 1 : 0,
        createdAtUtc,
        createdAtMs,
        input.ipHash,
        ua
      );

    return {
      id,
      userId: input.userId,
      tipo: input.tipo,
      versao: input.versao,
      aceito: input.aceito,
      createdAtUtc,
      createdAtMs,
      ipHash: input.ipHash,
      userAgent: ua,
    };
  }

  listByUser(userId: string): ConsentLogEntry[] {
    const rows = this.db
      .prepare(
        `SELECT id, user_id, tipo, versao, aceito, created_at_utc, created_at_ms, ip_hash, user_agent
         FROM consent_log
         WHERE user_id = ?
         ORDER BY created_at_ms DESC, rowid DESC`
      )
      .all(userId) as ConsentRow[];
    return rows.map(mapRow);
  }

  getSummaryForUser(userId: string, currentVersion: string): UserConsentSummary {
    const latestTerms = this.db
      .prepare(
        `SELECT versao, aceito, created_at_utc
         FROM consent_log
         WHERE user_id = ? AND tipo = 'termos_privacidade'
         ORDER BY created_at_ms DESC, rowid DESC
         LIMIT 1`
      )
      .get(userId) as { versao: string; aceito: number; created_at_utc: string } | undefined;

    const latestMarketing = this.db
      .prepare(
        `SELECT aceito, created_at_utc
         FROM consent_log
         WHERE user_id = ? AND tipo = 'comunicados'
         ORDER BY created_at_ms DESC, rowid DESC
         LIMIT 1`
      )
      .get(userId) as { aceito: number; created_at_utc: string } | undefined;

    const hasValidCurrentTerms =
      Boolean(latestTerms) &&
      latestTerms!.versao === currentVersion &&
      Boolean(latestTerms!.aceito);

    return {
      termsAcceptedVersion: latestTerms?.aceito ? latestTerms.versao : null,
      termsAcceptedAt: latestTerms?.aceito ? latestTerms.created_at_utc : null,
      needsTermsAcceptance: !hasValidCurrentTerms,
      marketingConsent: latestMarketing ? Boolean(latestMarketing.aceito) : false,
      marketingConsentUpdatedAt: latestMarketing ? latestMarketing.created_at_utc : null,
    };
  }

  isMarketingConsented(userId: string): boolean {
    const row = this.db
      .prepare(
        `SELECT aceito
         FROM consent_log
         WHERE user_id = ? AND tipo = 'comunicados'
         ORDER BY created_at_ms DESC, rowid DESC
         LIMIT 1`
      )
      .get(userId) as { aceito: number } | undefined;
    return row ? Boolean(row.aceito) : false;
  }

  listMarketingConsentedUserIds(): string[] {
    const rows = this.db
      .prepare(
        `SELECT c.user_id
         FROM consent_log c
         INNER JOIN (
           SELECT user_id, MAX(rowid) AS max_rowid
           FROM consent_log
           WHERE tipo = 'comunicados'
           GROUP BY user_id
         ) latest ON latest.user_id = c.user_id AND latest.max_rowid = c.rowid
         INNER JOIN users u ON u.id = c.user_id
         WHERE c.aceito = 1 AND u.status = 'active'`
      )
      .all() as Array<{ user_id: string }>;
    return rows.map((r) => r.user_id);
  }
}
