import crypto from 'node:crypto';
import type Database from 'better-sqlite3';
import {
  DEFAULT_GAP_CONFIG,
  INITIAL_AREAS,
  type TaxonomyBreadcrumbItem,
  type TaxonomyDuplicateSuggestion,
  type TaxonomyGapConfig,
  type TaxonomyGapItem,
  type TaxonomyLevel,
  type TaxonomyNodeAdminStats,
  type TaxonomyNodeRecord,
  type TaxonomyTreeNode,
} from '../../../shared/taxonomy.js';
import { formatSlugToLabel, mapSpecialtyName } from '../../utils/questionMapper.js';

const DEFAULT_SPECIALTY_TO_AREA: Record<string, string> = {
  // Clínica Médica
  'clinica-medica': 'area-clinica-medica',
  'cardiologia': 'area-clinica-medica',
  'endocrinologia': 'area-clinica-medica',
  'pneumologia': 'area-clinica-medica',
  'medicina-de-emergencia': 'area-clinica-medica',
  'infectologia': 'area-clinica-medica',
  'psiquiatria': 'area-clinica-medica',
  'alergia-imunologia': 'area-clinica-medica',
  'gastroenterologia': 'area-clinica-medica',
  'reumatologia': 'area-clinica-medica',
  'neurologia': 'area-clinica-medica',
  'nefrologia': 'area-clinica-medica',
  'hematologia': 'area-clinica-medica',
  'geriatria': 'area-clinica-medica',
  'dermatologia': 'area-clinica-medica',
  'hepatologia': 'area-clinica-medica',
  'medicina-intensiva': 'area-clinica-medica',
  'medicina-do-sono': 'area-clinica-medica',
  'oncologia': 'area-clinica-medica',
  'oncologia-clinica': 'area-clinica-medica',
  // Cirurgia
  'cirurgia-geral': 'area-cirurgia',
  'cirurgia-cardiovascular': 'area-cirurgia',
  'cirurgia-da-mao': 'area-cirurgia',
  'cirurgia-da-mão': 'area-cirurgia',
  'cirurgia-de-cabeca-e-pescoco': 'area-cirurgia',
  'cirurgia-do-aparelho-digestivo': 'area-cirurgia',
  'cirurgia-pediatrica': 'area-cirurgia',
  'cirurgia-plastica': 'area-cirurgia',
  'cirurgia-toracica': 'area-cirurgia',
  'angiologia': 'area-cirurgia',
  'ortopedia-e-traumatologia': 'area-cirurgia',
  'urologia': 'area-cirurgia',
  // Pediatria
  'pediatria': 'area-pediatria',
  // Ginecologia e Obstetrícia
  'ginecologia-obstetricia': 'area-ginecologia-obstetricia',
  // Medicina Preventiva e Saúde Coletiva
  'medicina-preventiva-social': 'area-medicina-preventiva',
  'medicina-familia-comunidade': 'area-medicina-preventiva',
  'medicina-do-trabalho': 'area-medicina-preventiva',
};

const UNCLASSIFIED_SLUG = 'sem-classificacao';
const UNCLASSIFIED_LABEL = 'Sem classificação';
const GAP_CONFIG_SETTING_KEY = 'taxonomy_gap_config';

interface TaxonomyRow {
  id: string;
  parent_id: string | null;
  level: TaxonomyLevel;
  slug: string;
  display_name: string;
  sort_order: number;
  active: number;
  merged_into_id: string | null;
  aliases: string;
}

export interface TaxonomyTreeFilter {
  search?: string;
  exams?: string[];
  includeGeneral?: boolean;
  boards?: string[];
  difficulties?: string[];
  status?: string;
  origin?: string;
  includeAdminStats?: boolean;
  userId?: string;
  includeInactive?: boolean;
}

export interface NodeAggregates {
  total: number;
  solved: number;
  correct: number;
  facil: number;
  media: number;
  dificil: number;
  semInfo: number;
  completeAlt: number;
  originIa: number;
  originImportada: number;
  originManual: number;
  originOther: number;
  examRevalida: number;
  examEnamed: number;
  examGeral: number;
}

function emptyAgg(): NodeAggregates {
  return {
    total: 0,
    solved: 0,
    correct: 0,
    facil: 0,
    media: 0,
    dificil: 0,
    semInfo: 0,
    completeAlt: 0,
    originIa: 0,
    originImportada: 0,
    originManual: 0,
    originOther: 0,
    examRevalida: 0,
    examEnamed: 0,
    examGeral: 0,
  };
}

function addAgg(target: NodeAggregates, source: NodeAggregates): void {
  target.total += source.total;
  target.solved += source.solved;
  target.correct += source.correct;
  target.facil += source.facil;
  target.media += source.media;
  target.dificil += source.dificil;
  target.semInfo += source.semInfo;
  target.completeAlt += source.completeAlt;
  target.originIa += source.originIa;
  target.originImportada += source.originImportada;
  target.originManual += source.originManual;
  target.originOther += source.originOther;
  target.examRevalida += source.examRevalida;
  target.examEnamed += source.examEnamed;
  target.examGeral += source.examGeral;
}

function mapNodeRow(r: TaxonomyRow): TaxonomyNodeRecord {
  let aliases: string[] = [];
  try {
    const parsed = JSON.parse(r.aliases || '[]');
    if (Array.isArray(parsed)) aliases = parsed.map(String);
  } catch {
    aliases = [];
  }
  return {
    id: r.id,
    parentId: r.parent_id,
    level: r.level,
    slug: r.slug,
    displayName: r.display_name,
    sortOrder: r.sort_order,
    active: Boolean(r.active),
    mergedIntoId: r.merged_into_id,
    aliases,
  };
}

export function normalizeTextForCompare(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[-_/]+/g, ' ')
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function computeStringSimilarity(a: string, b: string): number {
  const s1 = normalizeTextForCompare(a);
  const s2 = normalizeTextForCompare(b);
  if (!s1 || !s2) return 0;
  if (s1 === s2) return 1;
  if (s1.length < 2 || s2.length < 2) return 0;

  const bigrams = (s: string) => {
    const m = new Map<string, number>();
    for (let i = 0; i < s.length - 1; i++) {
      const bg = s.slice(i, i + 2);
      m.set(bg, (m.get(bg) ?? 0) + 1);
    }
    return m;
  };
  const b1 = bigrams(s1);
  const b2 = bigrams(s2);
  let overlap = 0;
  for (const [bg, count] of b1.entries()) {
    overlap += Math.min(count, b2.get(bg) ?? 0);
  }
  const total = (s1.length - 1) + (s2.length - 1);
  return total > 0 ? (2 * overlap) / total : 0;
}

export function isAiOriginValue(origin: string | null | undefined): boolean {
  if (!origin) return false;
  const norm = normalizeTextForCompare(origin);
  return norm === 'ia' || norm === 'gerada por ia' || norm === 'gerada ia' || norm === 'gerada qrub' || norm === 'ai';
}

export class SqliteTaxonomyRepository {
  constructor(private readonly db: Database.Database) {}

  getGapConfig(): TaxonomyGapConfig {
    const row = this.db
      .prepare('SELECT value_json FROM app_settings WHERE key = ?')
      .get(GAP_CONFIG_SETTING_KEY) as { value_json: string } | undefined;
    if (!row) return DEFAULT_GAP_CONFIG;
    try {
      const parsed = JSON.parse(row.value_json);
      return {
        minQuestionsPerTopic: Math.max(1, Number(parsed.minQuestionsPerTopic) || DEFAULT_GAP_CONFIG.minQuestionsPerTopic),
        difficultyTargets: {
          facil: Math.max(0, Number(parsed?.difficultyTargets?.facil) ?? DEFAULT_GAP_CONFIG.difficultyTargets.facil),
          media: Math.max(0, Number(parsed?.difficultyTargets?.media) ?? DEFAULT_GAP_CONFIG.difficultyTargets.media),
          dificil: Math.max(0, Number(parsed?.difficultyTargets?.dificil) ?? DEFAULT_GAP_CONFIG.difficultyTargets.dificil),
        },
      };
    } catch {
      return DEFAULT_GAP_CONFIG;
    }
  }

  saveGapConfig(config: TaxonomyGapConfig): TaxonomyGapConfig {
    const sanitized: TaxonomyGapConfig = {
      minQuestionsPerTopic: Math.min(500, Math.max(1, Math.round(config.minQuestionsPerTopic))),
      difficultyTargets: {
        facil: Math.max(0, Math.round(config.difficultyTargets.facil)),
        media: Math.max(0, Math.round(config.difficultyTargets.media)),
        dificil: Math.max(0, Math.round(config.difficultyTargets.dificil)),
      },
    };
    this.db
      .prepare(
        `INSERT INTO app_settings (key, value_json, updated_at)
         VALUES (?, ?, ?)
         ON CONFLICT (key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at`
      )
      .run(GAP_CONFIG_SETTING_KEY, JSON.stringify(sanitized), Date.now());
    return sanitized;
  }

  /**
   * Idempotent migration/population from existing questions table.
   * Preserves all existing node IDs, admin edits, and question data.
   */
  syncFromQuestions(): { createdNodes: number; linkedQuestions: number; unmappedSpecialties: number } {
    let createdNodes = 0;
    let linkedQuestions = 0;
    const now = Date.now();

    const tx = this.db.transaction(() => {
      // 1. Ensure initial areas exist
      const insertArea = this.db.prepare(
        `INSERT OR IGNORE INTO taxonomy_nodes (
          id, parent_id, level, slug, display_name, sort_order, active, merged_into_id, aliases, created_at, updated_at
        ) VALUES (?, NULL, 'area', ?, ?, ?, 1, NULL, '[]', ?, ?)`
      );
      for (const area of INITIAL_AREAS) {
        const info = insertArea.run(area.id, area.slug, area.displayName, area.sortOrder, now, now);
        createdNodes += info.changes;
      }

      // 2. Load existing nodes into fast lookup maps
      const allRows = this.db.prepare('SELECT * FROM taxonomy_nodes').all() as TaxonomyRow[];
      const byId = new Map<string, TaxonomyNodeRecord>();
      const byKey = new Map<string, TaxonomyNodeRecord>(); // `${level}|${parentId||''}|${slug}`
      const specBySlug = new Map<string, TaxonomyNodeRecord>();

      for (const r of allRows) {
        const n = mapNodeRow(r);
        byId.set(n.id, n);
        byKey.set(`${n.level}|${n.parentId ?? ''}|${n.slug}`, n);
        if (n.level === 'specialty' && !n.mergedIntoId) {
          specBySlug.set(n.slug, n);
          for (const alias of n.aliases) {
            specBySlug.set(alias.toLowerCase(), n);
          }
        }
      }

      const resolveActive = (nodeId: string): string => {
        let current = nodeId;
        const seen = new Set<string>();
        while (current && !seen.has(current)) {
          seen.add(current);
          const node = byId.get(current);
          if (!node || !node.mergedIntoId) break;
          current = node.mergedIntoId;
        }
        return current;
      };

      const insertNode = this.db.prepare(
        `INSERT INTO taxonomy_nodes (
          id, parent_id, level, slug, display_name, sort_order, active, merged_into_id, aliases, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, 1, NULL, '[]', ?, ?)`
      );
      const insertSpecAreaMap = this.db.prepare(
        `INSERT OR IGNORE INTO specialty_area_map (specialty_node_id, area_node_id, updated_at)
         VALUES (?, ?, ?)`
      );

      const getOrCreateSpecialty = (specSlugRaw: string, specNameRaw: string): TaxonomyNodeRecord => {
        const slug = specSlugRaw.trim().toLowerCase() || 'clinica-medica';
        const existing = specBySlug.get(slug);
        if (existing) {
          const activeId = resolveActive(existing.id);
          return byId.get(activeId) || existing;
        }

        const mappedAreaId = DEFAULT_SPECIALTY_TO_AREA[slug] || 'area-sem-area';
        const id = `tax-${crypto.randomUUID()}`;
        const displayName = specNameRaw?.trim() || mapSpecialtyName(slug);
        insertNode.run(id, mappedAreaId, 'specialty', slug, displayName, 100, now, now);
        insertSpecAreaMap.run(id, mappedAreaId, now);
        createdNodes += 1;

        const rec: TaxonomyNodeRecord = {
          id,
          parentId: mappedAreaId,
          level: 'specialty',
          slug,
          displayName,
          sortOrder: 100,
          active: true,
          mergedIntoId: null,
          aliases: [],
        };
        byId.set(id, rec);
        specBySlug.set(slug, rec);
        byKey.set(`specialty|${mappedAreaId}|${slug}`, rec);
        return rec;
      };

      const getOrCreateChild = (
        parentId: string,
        level: 'subspecialty' | 'subject',
        slugRaw: string | null | undefined,
        fallbackLabel?: string
      ): TaxonomyNodeRecord => {
        const cleanSlug = slugRaw?.trim() ? slugRaw.trim().toLowerCase() : UNCLASSIFIED_SLUG;
        const key = `${level}|${parentId}|${cleanSlug}`;
        const existing = byKey.get(key);
        if (existing) {
          const activeId = resolveActive(existing.id);
          return byId.get(activeId) || existing;
        }

        const id = `tax-${crypto.randomUUID()}`;
        const displayName =
          cleanSlug === UNCLASSIFIED_SLUG
            ? UNCLASSIFIED_LABEL
            : fallbackLabel?.trim() || formatSlugToLabel(cleanSlug);
        const sortOrder = cleanSlug === UNCLASSIFIED_SLUG ? 9999 : 100;

        insertNode.run(id, parentId, level, cleanSlug, displayName, sortOrder, now, now);
        createdNodes += 1;

        const rec: TaxonomyNodeRecord = {
          id,
          parentId,
          level,
          slug: cleanSlug,
          displayName,
          sortOrder,
          active: true,
          mergedIntoId: null,
          aliases: [],
        };
        byId.set(id, rec);
        byKey.set(key, rec);
        return rec;
      };

      // 3. Ensure every distinct combo in questions exists and link unlinked questions
      const combos = this.db
        .prepare(
          `SELECT DISTINCT specialty_id, specialty_name, subspecialty_id, subject_id
           FROM questions
           WHERE taxonomy_node_id IS NULL OR taxonomy_node_id = ''
              OR taxonomy_node_id NOT IN (SELECT id FROM taxonomy_nodes WHERE merged_into_id IS NULL)`
        )
        .all() as Array<{
        specialty_id: string;
        specialty_name: string;
        subspecialty_id: string | null;
        subject_id: string | null;
      }>;

      const updateQuestionsStmt = this.db.prepare(
        `UPDATE questions
         SET taxonomy_node_id = ?
         WHERE specialty_id = ?
           AND COALESCE(subspecialty_id, '') = COALESCE(?, '')
           AND COALESCE(subject_id, '') = COALESCE(?, '')
           AND (taxonomy_node_id IS NULL OR taxonomy_node_id = ''
                OR taxonomy_node_id NOT IN (SELECT id FROM taxonomy_nodes WHERE merged_into_id IS NULL))`
      );

      for (const c of combos) {
        const specNode = getOrCreateSpecialty(c.specialty_id, c.specialty_name);
        const subNode = getOrCreateChild(specNode.id, 'subspecialty', c.subspecialty_id);
        const subjNode = getOrCreateChild(subNode.id, 'subject', c.subject_id);
        const info = updateQuestionsStmt.run(subjNode.id, c.specialty_id, c.subspecialty_id, c.subject_id);
        linkedQuestions += info.changes;
      }

      // 4. Also ensure existing specialty_area_map reflects parent_id for any mapped specialty
      const mapped = this.db
        .prepare("SELECT COUNT(*) as c FROM taxonomy_nodes WHERE level = 'specialty' AND merged_into_id IS NULL AND parent_id = 'area-sem-area'")
        .get() as { c: number };
      return mapped.c;
    });

    const unmappedSpecialties = tx();
    return { createdNodes, linkedQuestions, unmappedSpecialties };
  }

  resolveNodeIdForQuestion(
    specialtyId: string,
    specialtyName: string,
    subspecialtyId: string | null,
    subjectId: string | null
  ): string {
    const now = Date.now();
    const specSlug = specialtyId.trim().toLowerCase() || 'clinica-medica';

    const findActiveBySlug = (level: TaxonomyLevel, parentId: string | null, slug: string) => {
      if (parentId) {
        return this.db
          .prepare(
            `SELECT * FROM taxonomy_nodes
             WHERE level = ? AND parent_id = ? AND slug = ? AND merged_into_id IS NULL
             LIMIT 1`
          )
          .get(level, parentId, slug) as TaxonomyRow | undefined;
      }
      return this.db
        .prepare(
          `SELECT * FROM taxonomy_nodes
           WHERE level = ? AND slug = ? AND merged_into_id IS NULL
           LIMIT 1`
        )
        .get(level, slug) as TaxonomyRow | undefined;
    };

    const insertNode = (parentId: string, level: TaxonomyLevel, slug: string, displayName: string, sortOrder: number) => {
      const id = `tax-${crypto.randomUUID()}`;
      this.db
        .prepare(
          `INSERT INTO taxonomy_nodes (
            id, parent_id, level, slug, display_name, sort_order, active, merged_into_id, aliases, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, 1, NULL, '[]', ?, ?)`
        )
        .run(id, parentId, level, slug, displayName, sortOrder, now, now);
      return id;
    };

    let specRow = findActiveBySlug('specialty', null, specSlug);
    let specId = specRow?.id;
    if (!specId) {
      const areaId = DEFAULT_SPECIALTY_TO_AREA[specSlug] || 'area-sem-area';
      specId = insertNode(areaId, 'specialty', specSlug, specialtyName || mapSpecialtyName(specSlug), 100);
      this.db
        .prepare('INSERT OR IGNORE INTO specialty_area_map (specialty_node_id, area_node_id, updated_at) VALUES (?, ?, ?)')
        .run(specId, areaId, now);
    }

    const subSlug = subspecialtyId?.trim() ? subspecialtyId.trim().toLowerCase() : UNCLASSIFIED_SLUG;
    let subRow = findActiveBySlug('subspecialty', specId, subSlug);
    const subId =
      subRow?.id ||
      insertNode(
        specId,
        'subspecialty',
        subSlug,
        subSlug === UNCLASSIFIED_SLUG ? UNCLASSIFIED_LABEL : formatSlugToLabel(subSlug),
        subSlug === UNCLASSIFIED_SLUG ? 9999 : 100
      );

    const subjSlug = subjectId?.trim() ? subjectId.trim().toLowerCase() : UNCLASSIFIED_SLUG;
    let subjRow = findActiveBySlug('subject', subId, subjSlug);
    const subjId =
      subjRow?.id ||
      insertNode(
        subId,
        'subject',
        subjSlug,
        subjSlug === UNCLASSIFIED_SLUG ? UNCLASSIFIED_LABEL : formatSlugToLabel(subjSlug),
        subjSlug === UNCLASSIFIED_SLUG ? 9999 : 100
      );

    return subjId;
  }

  findNodeById(id: string): TaxonomyNodeRecord | null {
    const row = this.db.prepare('SELECT * FROM taxonomy_nodes WHERE id = ?').get(id) as TaxonomyRow | undefined;
    return row ? mapNodeRow(row) : null;
  }

  resolveActiveNodeId(id: string): string | null {
    let current = id;
    const seen = new Set<string>();
    while (current && !seen.has(current)) {
      seen.add(current);
      const row = this.db
        .prepare('SELECT id, merged_into_id FROM taxonomy_nodes WHERE id = ?')
        .get(current) as { id: string; merged_into_id: string | null } | undefined;
      if (!row) return null;
      if (!row.merged_into_id) return row.id;
      current = row.merged_into_id;
    }
    return null;
  }

  getDescendantNodeIds(nodeId: string): string[] {
    const rootId = this.resolveActiveNodeId(nodeId);
    if (!rootId) return [];

    const rows = this.db
      .prepare('SELECT id, parent_id FROM taxonomy_nodes WHERE merged_into_id IS NULL')
      .all() as Array<{ id: string; parent_id: string | null }>;

    const childrenMap = new Map<string, string[]>();
    for (const r of rows) {
      if (!r.parent_id) continue;
      const list = childrenMap.get(r.parent_id) || [];
      list.push(r.id);
      childrenMap.set(r.parent_id, list);
    }

    const result: string[] = [];
    const stack: string[] = [rootId];
    const seen = new Set<string>();
    while (stack.length > 0) {
      const cur = stack.pop()!;
      if (seen.has(cur)) continue;
      seen.add(cur);
      result.push(cur);
      const kids = childrenMap.get(cur);
      if (kids) {
        for (const k of kids) stack.push(k);
      }
    }
    return result;
  }

  getBreadcrumb(taxonomyNodeId: string | null | undefined): TaxonomyBreadcrumbItem[] {
    if (!taxonomyNodeId) return [];
    const activeId = this.resolveActiveNodeId(taxonomyNodeId);
    if (!activeId) return [];

    const trail: TaxonomyBreadcrumbItem[] = [];
    let cur: string | null = activeId;
    const seen = new Set<string>();
    while (cur && !seen.has(cur)) {
      seen.add(cur);
      const row = this.db
        .prepare('SELECT id, parent_id, level, slug, display_name FROM taxonomy_nodes WHERE id = ?')
        .get(cur) as { id: string; parent_id: string | null; level: TaxonomyLevel; slug: string; display_name: string } | undefined;
      if (!row) break;
      trail.push({
        id: row.id,
        level: row.level,
        displayName: row.display_name,
        slug: row.slug,
      });
      cur = row.parent_id;
    }
    return trail.reverse();
  }

  private buildQuestionFilterClauses(filter: TaxonomyTreeFilter): { clauses: string[]; args: unknown[] } {
    const clauses: string[] = [];
    const args: unknown[] = [];

    if (filter.status && filter.status !== 'all') {
      clauses.push('q.status = ?');
      args.push(filter.status);
    }

    if (filter.difficulties && filter.difficulties.length > 0) {
      const hasNull = filter.difficulties.includes('null') || filter.difficulties.includes('Sem informação');
      const nonNull = filter.difficulties.filter((d) => d !== 'null' && d !== 'Sem informação');
      const parts: string[] = [];
      if (hasNull) parts.push('q.difficulty IS NULL');
      if (nonNull.length > 0) {
        parts.push(`q.difficulty IN (${nonNull.map(() => '?').join(',')})`);
        args.push(...nonNull);
      }
      if (parts.length > 0) clauses.push(`(${parts.join(' OR ')})`);
    }

    if (filter.boards && filter.boards.length > 0) {
      const hasNull = filter.boards.includes('null') || filter.boards.includes('Sem informação');
      const nonNull = filter.boards.filter((b) => b !== 'null' && b !== 'Sem informação');
      const parts: string[] = [];
      if (hasNull) parts.push('q.board IS NULL');
      if (nonNull.length > 0) {
        parts.push(`q.board IN (${nonNull.map(() => '?').join(',')})`);
        args.push(...nonNull);
      }
      if (parts.length > 0) clauses.push(`(${parts.join(' OR ')})`);
    }

    if (filter.exams && filter.exams.length > 0) {
      const wantsUnclassified = filter.exams.includes('unclassified') || filter.exams.includes('general');
      const specific = filter.exams.filter((e) => e !== 'unclassified' && e !== 'general');
      const parts: string[] = [];
      if (specific.length > 0) {
        const ph = specific.map(() => '?').join(',');
        parts.push(`EXISTS (SELECT 1 FROM json_each(q.exams) WHERE json_each.value IN (${ph}))`);
        args.push(...specific);
      }
      if (wantsUnclassified || (filter.includeGeneral && specific.length > 0)) {
        parts.push("json_array_length(COALESCE(q.exams, '[]')) = 0");
      }
      if (parts.length > 0) clauses.push(`(${parts.join(' OR ')})`);
    }

    if (filter.origin && filter.origin !== 'all') {
      if (filter.origin === 'ia') {
        clauses.push("LOWER(q.origin) IN ('ia', 'gerada por ia', 'gerada_ia', 'gerada_qrub', 'ai')");
      } else {
        clauses.push('q.origin = ?');
        args.push(filter.origin);
      }
    }

    return { clauses, args };
  }

  getTree(filter: TaxonomyTreeFilter = {}): {
    tree: TaxonomyTreeNode[];
    totalQuestions: number;
    gapConfig: TaxonomyGapConfig;
  } {
    const gapConfig = this.getGapConfig();
    const activeOnlyClause = filter.includeInactive ? '' : 'AND active = 1';
    const nodeRows = this.db
      .prepare(
        `SELECT * FROM taxonomy_nodes
         WHERE merged_into_id IS NULL ${activeOnlyClause}
         ORDER BY sort_order ASC, display_name ASC`
      )
      .all() as TaxonomyRow[];

    const nodeMap = new Map<string, TaxonomyNodeRecord>();
    for (const r of nodeRows) {
      nodeMap.set(r.id, mapNodeRow(r));
    }

    // Single aggregated query over questions (with optional user answers)
    const { clauses, args } = this.buildQuestionFilterClauses(filter);
    const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    const hasUser = Boolean(filter.userId);
    const joinSql = hasUser
      ? 'LEFT JOIN user_answers ua ON ua.question_id = q.id AND ua.user_id = ?'
      : '';
    const queryArgs = hasUser ? [filter.userId, ...args] : args;

    const aggRows = this.db
      .prepare(
        `SELECT
           q.taxonomy_node_id AS node_id,
           COUNT(*) AS total,
           ${hasUser ? 'SUM(CASE WHEN ua.question_id IS NOT NULL THEN 1 ELSE 0 END)' : '0'} AS solved,
           ${hasUser ? 'SUM(CASE WHEN ua.is_correct = 1 THEN 1 ELSE 0 END)' : '0'} AS correct,
           SUM(CASE WHEN q.difficulty = 'Fácil' THEN 1 ELSE 0 END) AS facil,
           SUM(CASE WHEN q.difficulty = 'Média' THEN 1 ELSE 0 END) AS media,
           SUM(CASE WHEN q.difficulty = 'Difícil' THEN 1 ELSE 0 END) AS dificil,
           SUM(CASE WHEN q.difficulty IS NULL THEN 1 ELSE 0 END) AS sem_info,
           SUM(CASE WHEN (
             SELECT COUNT(*) FROM json_each(COALESCE(q.alternative_explanations_json, '{}'))
             WHERE TRIM(CAST(json_each.value AS TEXT)) != ''
           ) >= json_array_length(COALESCE(q.options_json, '[]'))
           AND json_array_length(COALESCE(q.options_json, '[]')) > 0
           THEN 1 ELSE 0 END) AS complete_alt,
           SUM(CASE WHEN LOWER(q.origin) IN ('ia', 'gerada por ia', 'gerada_ia', 'gerada_qrub', 'ai') THEN 1 ELSE 0 END) AS origin_ia,
           SUM(CASE WHEN LOWER(q.origin) = 'importada' THEN 1 ELSE 0 END) AS origin_importada,
           SUM(CASE WHEN LOWER(q.origin) = 'manual' OR LOWER(q.origin) LIKE 'criada%' THEN 1 ELSE 0 END) AS origin_manual,
           SUM(CASE WHEN EXISTS (SELECT 1 FROM json_each(COALESCE(q.exams, '[]')) WHERE json_each.value = 'revalida') THEN 1 ELSE 0 END) AS exam_revalida,
           SUM(CASE WHEN EXISTS (SELECT 1 FROM json_each(COALESCE(q.exams, '[]')) WHERE json_each.value = 'enamed') THEN 1 ELSE 0 END) AS exam_enamed,
           SUM(CASE WHEN json_array_length(COALESCE(q.exams, '[]')) = 0 THEN 1 ELSE 0 END) AS exam_geral
         FROM questions q
         ${joinSql}
         ${whereSql}
         GROUP BY q.taxonomy_node_id`
      )
      .all(...queryArgs) as Array<{
      node_id: string | null;
      total: number;
      solved: number;
      correct: number;
      facil: number;
      media: number;
      dificil: number;
      sem_info: number;
      complete_alt: number;
      origin_ia: number;
      origin_importada: number;
      origin_manual: number;
      exam_revalida: number;
      exam_enamed: number;
      exam_geral: number;
    }>;

    const directAggMap = new Map<string, NodeAggregates>();
    let totalQuestions = 0;

    for (const r of aggRows) {
      totalQuestions += r.total;
      if (!r.node_id) continue;
      const otherOrigin = Math.max(0, r.total - r.origin_ia - r.origin_importada - r.origin_manual);
      directAggMap.set(r.node_id, {
        total: r.total,
        solved: r.solved || 0,
        correct: r.correct || 0,
        facil: r.facil || 0,
        media: r.media || 0,
        dificil: r.dificil || 0,
        semInfo: r.sem_info || 0,
        completeAlt: r.complete_alt || 0,
        originIa: r.origin_ia || 0,
        originImportada: r.origin_importada || 0,
        originManual: r.origin_manual || 0,
        originOther: otherOrigin,
        examRevalida: r.exam_revalida || 0,
        examEnamed: r.exam_enamed || 0,
        examGeral: r.exam_geral || 0,
      });
    }

    // Build parent -> children map
    const childrenMap = new Map<string, TaxonomyNodeRecord[]>();
    const roots: TaxonomyNodeRecord[] = [];
    for (const node of nodeMap.values()) {
      if (!node.parentId || !nodeMap.has(node.parentId)) {
        roots.push(node);
      } else {
        const arr = childrenMap.get(node.parentId) || [];
        arr.push(node);
        childrenMap.set(node.parentId, arr);
      }
    }

    const computeGapStats = (agg: NodeAggregates): TaxonomyNodeAdminStats => {
      const target = gapConfig.minQuestionsPerTopic;
      const missing = Math.max(0, target - agg.total);
      const status: 'red' | 'yellow' | 'green' =
        agg.total === 0 || agg.total < Math.ceil(target * 0.5)
          ? 'red'
          : agg.total < target
          ? 'yellow'
          : 'green';

      const missingDifficulties: string[] = [];
      if (agg.facil === 0 && gapConfig.difficultyTargets.facil > 0) missingDifficulties.push('Fácil');
      if (agg.media === 0 && gapConfig.difficultyTargets.media > 0) missingDifficulties.push('Média');
      if (agg.dificil === 0 && gapConfig.difficultyTargets.dificil > 0) missingDifficulties.push('Difícil');

      return {
        byDifficulty: {
          facil: agg.facil,
          media: agg.media,
          dificil: agg.dificil,
          semInfo: agg.semInfo,
        },
        completeAltExplanationsCount: agg.completeAlt,
        completeAltExplanationsPct: agg.total > 0 ? Math.round((agg.completeAlt / agg.total) * 100) : 0,
        byOrigin: {
          ia: agg.originIa,
          importada: agg.originImportada,
          manual: agg.originManual,
          other: agg.originOther,
        },
        byExam: {
          revalida: agg.examRevalida,
          enamed: agg.examEnamed,
          geral: agg.examGeral,
        },
        gap: {
          status,
          target,
          missing,
          missingDifficulties,
        },
      };
    };

    const buildNode = (node: TaxonomyNodeRecord): { treeNode: TaxonomyTreeNode; agg: NodeAggregates } => {
      const direct = directAggMap.get(node.id) || emptyAgg();
      const totalAgg = { ...direct };

      const childRecords = childrenMap.get(node.id) || [];
      const childTrees: TaxonomyTreeNode[] = [];

      for (const child of childRecords) {
        const built = buildNode(child);
        addAgg(totalAgg, built.agg);
        childTrees.push(built.treeNode);
      }

      const treeNode: TaxonomyTreeNode = {
        id: node.id,
        parentId: node.parentId,
        level: node.level,
        slug: node.slug,
        displayName: node.displayName,
        sortOrder: node.sortOrder,
        active: node.active,
        mergedIntoId: node.mergedIntoId,
        aliases: node.aliases,
        isUnclassified: node.slug === UNCLASSIFIED_SLUG || node.id === 'area-sem-area',
        total: totalAgg.total,
        directCount: direct.total,
        children: childTrees,
      };

      if (hasUser) {
        treeNode.solved = totalAgg.solved;
        treeNode.correct = totalAgg.correct;
        treeNode.accuracyPct =
          totalAgg.solved > 0 ? Math.round((totalAgg.correct / totalAgg.solved) * 100) : 0;
      }

      if (filter.includeAdminStats) {
        treeNode.adminStats = computeGapStats(totalAgg);
      }

      return { treeNode, agg: totalAgg };
    };

    const tree = roots.map((r) => buildNode(r).treeNode);
    return { tree, totalQuestions, gapConfig };
  }

  getGapItems(filter: TaxonomyTreeFilter = {}): {
    items: TaxonomyGapItem[];
    gapConfig: TaxonomyGapConfig;
  } {
    const { tree, gapConfig } = this.getTree({
      ...filter,
      includeAdminStats: true,
      includeInactive: false,
    });

    const items: TaxonomyGapItem[] = [];

    const walk = (
      node: TaxonomyTreeNode,
      pathNames: string[],
      specSlug: string | null,
      subSlug: string | null
    ) => {
      const nextPath = [...pathNames, node.displayName];
      const nextSpec = node.level === 'specialty' ? node.slug : specSlug;
      const nextSub = node.level === 'subspecialty' && !node.isUnclassified ? node.slug : subSlug;

      if (node.level === 'subject' && !node.isUnclassified && node.adminStats) {
        items.push({
          nodeId: node.id,
          level: node.level,
          displayName: node.displayName,
          fullPath: nextPath.join(' > '),
          total: node.total,
          target: node.adminStats.gap.target,
          missing: node.adminStats.gap.missing,
          status: node.adminStats.gap.status,
          missingDifficulties: node.adminStats.gap.missingDifficulties,
          byDifficulty: node.adminStats.byDifficulty,
          specialtyId: nextSpec,
          subspecialtyId: nextSub,
          subjectId: node.slug,
        });
      }

      for (const child of node.children) {
        walk(child, nextPath, nextSpec, nextSub);
      }
    };

    for (const root of tree) {
      walk(root, [], null, null);
    }

    // Sort by lowest coverage (largest missing count first, then lowest total, then name)
    items.sort((a, b) => {
      if (b.missing !== a.missing) return b.missing - a.missing;
      if (a.total !== b.total) return a.total - b.total;
      return a.fullPath.localeCompare(b.fullPath, 'pt-BR');
    });

    return { items, gapConfig };
  }

  getUnmappedSpecialties(): TaxonomyNodeRecord[] {
    const rows = this.db
      .prepare(
        `SELECT * FROM taxonomy_nodes
         WHERE level = 'specialty' AND parent_id = 'area-sem-area' AND merged_into_id IS NULL
         ORDER BY display_name ASC`
      )
      .all() as TaxonomyRow[];
    return rows.map(mapNodeRow);
  }

  getDuplicateSuggestions(minSimilarity = 0.8): TaxonomyDuplicateSuggestion[] {
    const rows = this.db
      .prepare(
        `SELECT tn.*, (
           SELECT COUNT(*) FROM questions q
           WHERE q.taxonomy_node_id = tn.id
              OR (tn.level = 'specialty' AND q.specialty_id = tn.slug)
              OR (tn.level = 'subspecialty' AND q.subspecialty_id = tn.slug)
              OR (tn.level = 'subject' AND q.subject_id = tn.slug)
         ) AS q_count
         FROM taxonomy_nodes tn
         WHERE tn.merged_into_id IS NULL AND tn.level != 'area' AND tn.slug != ?
         ORDER BY tn.level ASC, tn.display_name ASC`
      )
      .all(UNCLASSIFIED_SLUG) as Array<TaxonomyRow & { q_count: number }>;

    const byLevel = new Map<TaxonomyLevel, Array<{ node: TaxonomyNodeRecord; count: number }>>();
    for (const r of rows) {
      const list = byLevel.get(r.level) || [];
      list.push({ node: mapNodeRow(r), count: r.q_count });
      byLevel.set(r.level, list);
    }

    const suggestions: TaxonomyDuplicateSuggestion[] = [];
    for (const [level, list] of byLevel.entries()) {
      for (let i = 0; i < list.length; i++) {
        for (let j = i + 1; j < list.length; j++) {
          const a = list[i];
          const b = list[j];
          // For subspecialty/subject only compare within same parent or exact normalized match
          const normA = normalizeTextForCompare(a.node.displayName);
          const normB = normalizeTextForCompare(b.node.displayName);
          const sameParent = a.node.parentId === b.node.parentId;
          if (level !== 'specialty' && !sameParent && normA !== normB) continue;

          const sim = computeStringSimilarity(a.node.displayName, b.node.displayName);
          if (sim >= minSimilarity) {
            const [source, target] = a.count <= b.count ? [a, b] : [b, a];
            suggestions.push({
              level,
              source: source.node,
              target: target.node,
              similarity: Math.round(sim * 100),
              sourceQuestionCount: source.count,
              targetQuestionCount: target.count,
            });
          }
        }
      }
    }

    suggestions.sort((x, y) => y.similarity - x.similarity);
    return suggestions.slice(0, 100);
  }

  createNode(input: {
    parentId: string | null;
    level: TaxonomyLevel;
    displayName: string;
    slug?: string;
    sortOrder?: number;
  }): TaxonomyNodeRecord {
    const id = `tax-${crypto.randomUUID()}`;
    const displayName = input.displayName.trim();
    const slug = (
      input.slug?.trim() ||
      displayName
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
    ).toLowerCase();
    const now = Date.now();
    const sortOrder = input.sortOrder ?? 100;

    this.db
      .prepare(
        `INSERT INTO taxonomy_nodes (
          id, parent_id, level, slug, display_name, sort_order, active, merged_into_id, aliases, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, 1, NULL, '[]', ?, ?)`
      )
      .run(id, input.parentId, input.level, slug, displayName, sortOrder, now, now);

    if (input.level === 'specialty' && input.parentId) {
      this.db
        .prepare(
          `INSERT INTO specialty_area_map (specialty_node_id, area_node_id, updated_at)
           VALUES (?, ?, ?)
           ON CONFLICT (specialty_node_id) DO UPDATE SET area_node_id = excluded.area_node_id, updated_at = excluded.updated_at`
        )
        .run(id, input.parentId, now);
    }

    return this.findNodeById(id)!;
  }

  updateNode(
    id: string,
    patch: { displayName?: string; sortOrder?: number; active?: boolean; parentId?: string | null }
  ): TaxonomyNodeRecord | null {
    const existing = this.findNodeById(id);
    if (!existing) return null;

    const nextDisplayName = patch.displayName !== undefined ? patch.displayName.trim() : existing.displayName;
    const nextSortOrder = patch.sortOrder !== undefined ? Math.round(patch.sortOrder) : existing.sortOrder;
    const nextActive = patch.active !== undefined ? patch.active : existing.active;
    const nextParentId = patch.parentId !== undefined ? patch.parentId : existing.parentId;
    const now = Date.now();

    const tx = this.db.transaction(() => {
      this.db
        .prepare(
          `UPDATE taxonomy_nodes
           SET display_name = ?, sort_order = ?, active = ?, parent_id = ?, updated_at = ?
           WHERE id = ?`
        )
        .run(nextDisplayName, nextSortOrder, nextActive ? 1 : 0, nextParentId, now, id);

      if (existing.level === 'specialty' && patch.parentId !== undefined && patch.parentId) {
        this.db
          .prepare(
            `INSERT INTO specialty_area_map (specialty_node_id, area_node_id, updated_at)
             VALUES (?, ?, ?)
             ON CONFLICT (specialty_node_id) DO UPDATE SET area_node_id = excluded.area_node_id, updated_at = excluded.updated_at`
          )
          .run(id, patch.parentId, now);
      }
    });
    tx();

    return this.findNodeById(id);
  }

  mapSpecialtyToArea(specialtyNodeId: string, areaNodeId: string): TaxonomyNodeRecord | null {
    const spec = this.findNodeById(specialtyNodeId);
    const area = this.findNodeById(areaNodeId);
    if (!spec || spec.level !== 'specialty') return null;
    if (!area || area.level !== 'area') return null;
    return this.updateNode(specialtyNodeId, { parentId: areaNodeId });
  }

  previewMerge(sourceId: string, targetId: string): {
    ok: boolean;
    error?: string;
    sourceQuestionsCount: number;
    targetQuestionsCount: number;
    sourceChildrenCount: number;
  } {
    const source = this.findNodeById(sourceId);
    const target = this.findNodeById(targetId);
    if (!source || !target) {
      return { ok: false, error: 'Nó de origem ou destino não encontrado.', sourceQuestionsCount: 0, targetQuestionsCount: 0, sourceChildrenCount: 0 };
    }
    if (source.id === target.id) {
      return { ok: false, error: 'Origem e destino não podem ser o mesmo nó.', sourceQuestionsCount: 0, targetQuestionsCount: 0, sourceChildrenCount: 0 };
    }
    if (source.level !== target.level) {
      return { ok: false, error: 'Apenas nós do mesmo nível podem ser mesclados.', sourceQuestionsCount: 0, targetQuestionsCount: 0, sourceChildrenCount: 0 };
    }
    if (source.mergedIntoId || target.mergedIntoId) {
      return { ok: false, error: 'Um dos nós já foi mesclado anteriormente.', sourceQuestionsCount: 0, targetQuestionsCount: 0, sourceChildrenCount: 0 };
    }

    const sourceIds = this.getDescendantNodeIds(source.id);
    const targetIds = this.getDescendantNodeIds(target.id);
    if (sourceIds.includes(target.id)) {
      return { ok: false, error: 'Não é possível mesclar um nó dentro de um descendente.', sourceQuestionsCount: 0, targetQuestionsCount: 0, sourceChildrenCount: 0 };
    }

    const countFor = (ids: string[]) => {
      if (ids.length === 0) return 0;
      const ph = ids.map(() => '?').join(',');
      const row = this.db
        .prepare(`SELECT COUNT(*) as c FROM questions WHERE taxonomy_node_id IN (${ph})`)
        .get(...ids) as { c: number };
      return row.c;
    };

    const childRow = this.db
      .prepare('SELECT COUNT(*) as c FROM taxonomy_nodes WHERE parent_id = ? AND merged_into_id IS NULL')
      .get(source.id) as { c: number };

    return {
      ok: true,
      sourceQuestionsCount: countFor(sourceIds),
      targetQuestionsCount: countFor(targetIds),
      sourceChildrenCount: childRow.c,
    };
  }

  mergeNodes(sourceId: string, targetId: string): {
    ok: boolean;
    error?: string;
    movedQuestions: number;
    movedChildren: number;
  } {
    const preview = this.previewMerge(sourceId, targetId);
    if (!preview.ok) {
      return { ok: false, error: preview.error, movedQuestions: 0, movedChildren: 0 };
    }

    const source = this.findNodeById(sourceId)!;
    const target = this.findNodeById(targetId)!;
    const now = Date.now();
    let movedQuestions = 0;
    let movedChildren = 0;

    const tx = this.db.transaction(() => {
      // 1. Update aliases on target
      const nextAliases = Array.from(
        new Set([...target.aliases, source.slug, source.displayName])
      ).filter((a) => a && a !== target.slug && a !== target.displayName);
      this.db
        .prepare('UPDATE taxonomy_nodes SET aliases = ?, updated_at = ? WHERE id = ?')
        .run(JSON.stringify(nextAliases), now, target.id);

      // 2. Move direct questions pointing directly at source
      const qDirect = this.db
        .prepare('UPDATE questions SET taxonomy_node_id = ?, updated_at = ? WHERE taxonomy_node_id = ?')
        .run(target.id, now, source.id);
      movedQuestions += qDirect.changes;

      // 3. Reparent children of source to target (and update legacy text columns on descendant questions)
      const kids = this.db
        .prepare('UPDATE taxonomy_nodes SET parent_id = ?, updated_at = ? WHERE parent_id = ? AND merged_into_id IS NULL')
        .run(target.id, now, source.id);
      movedChildren = kids.changes;

      if (source.level === 'specialty') {
        const legacy = this.db
          .prepare('UPDATE questions SET specialty_id = ?, specialty_name = ?, updated_at = ? WHERE specialty_id = ?')
          .run(target.slug, target.displayName, now, source.slug);
        movedQuestions = Math.max(movedQuestions, legacy.changes);
      } else if (source.level === 'subspecialty') {
        const allDesc = this.getDescendantNodeIds(target.id);
        if (allDesc.length > 0) {
          const ph = allDesc.map(() => '?').join(',');
          const legacy = this.db
            .prepare(`UPDATE questions SET subspecialty_id = ?, updated_at = ? WHERE subspecialty_id = ? AND taxonomy_node_id IN (${ph})`)
            .run(target.slug, now, source.slug, ...allDesc);
          movedQuestions = Math.max(movedQuestions, legacy.changes);
        }
      } else if (source.level === 'subject') {
        const legacy = this.db
          .prepare('UPDATE questions SET subject_id = ?, updated_at = ? WHERE subject_id = ? AND taxonomy_node_id = ?')
          .run(target.slug, now, source.slug, target.id);
        movedQuestions = Math.max(movedQuestions, legacy.changes);
      }

      // 4. Redirect any previously merged nodes pointing to source -> target
      this.db
        .prepare('UPDATE taxonomy_nodes SET merged_into_id = ?, updated_at = ? WHERE merged_into_id = ?')
        .run(target.id, now, source.id);

      // 5. Mark source as merged and inactive
      this.db
        .prepare('UPDATE taxonomy_nodes SET merged_into_id = ?, active = 0, updated_at = ? WHERE id = ?')
        .run(target.id, now, source.id);
    });
    tx();

    return { ok: true, movedQuestions, movedChildren };
  }
}
