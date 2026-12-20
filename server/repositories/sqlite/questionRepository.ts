import type Database from 'better-sqlite3';
import {
  DEFAULT_SPECIALTY_GOAL,
  type SpecialtySummaryAreaGroup,
  type SpecialtySummaryResponse,
  type SpecialtySummaryRow,
  type SpecialtySummaryTotals,
} from '../../../shared/taxonomy.js';
import type { MappedQuestionStatus, NormalizedQuestionRecord } from '../../utils/questionMapper.js';

export interface ExamDefinition {
  slug: string;
  name: string;
  active: boolean;
  sortOrder: number;
}

export interface QuestionListFilter {
  search?: string;
  specialty?: string;
  specialties?: string[];
  subspecialty?: string;
  subject?: string;
  taxonomyNodeIds?: string[];
  difficulty?: string;
  difficulties?: string[];
  board?: string;
  boards?: string[];
  year?: number | null;
  years?: number[];
  exam?: string;
  exams?: string[];
  includeGeneral?: boolean;
  status?: string;
  statuses?: string[];
  origin?: string;
  limit?: number;
  offset?: number;
}

export interface QuestionEntity {
  id: string;
  code: string;
  specialtyId: string;
  specialtyName: string;
  subspecialtyId: string | null;
  subjectId: string | null;
  taxonomyNodeId?: string | null;
  topic: string;
  difficulty: 'Fácil' | 'Média' | 'Difícil' | null;
  board: string | null;
  year: number | null;
  stem: string;
  imageUrl: string | null;
  imageAlt: string | null;
  imageCaption: string | null;
  options: Array<{ id: string; letter: string; text: string }>;
  correctOptionId: string;
  explanation: string;
  alternativeExplanations: Record<string, string>;
  status: MappedQuestionStatus;
  origin: string;
  exams: string[];
  metadata: Record<string, unknown>;
  createdAt: number;
  updatedAt: number;
}

export interface QuestionRepository {
  listExams(onlyActive?: boolean): ExamDefinition[];
  upsertBatch(
    items: NormalizedQuestionRecord[],
    mode?: 'upsert' | 'skip-existing'
  ): { inserted: number; updated: number; skipped: number };
  findById(id: string): QuestionEntity | null;
  findByIds(ids: string[]): QuestionEntity[];
  list(filter?: QuestionListFilter): { items: QuestionEntity[]; total: number };
  countAll(status?: string): number;
  getTaxonomySummary(onlyActive?: boolean): {
    total: number;
    unclassifiedExamCount: number;
    exams: Array<{ slug: string; name: string; count: number }>;
    specialties: Array<{
      specialtyId: string;
      specialtyName: string;
      count: number;
      subspecialties: Array<{ id: string; count: number }>;
      subjects: Array<{ id: string; count: number }>;
    }>;
    boards: Array<{ board: string; count: number }>;
    years: Array<{ year: number; count: number }>;
    difficulties: Array<{ difficulty: string; count: number }>;
  };
  save(record: NormalizedQuestionRecord): QuestionEntity;
  bulkUpdate(
    ids: string[],
    patch: {
      status?: MappedQuestionStatus;
      specialtyId?: string;
      specialtyName?: string;
      difficulty?: 'Fácil' | 'Média' | 'Difícil' | null;
    }
  ): number;
  bulkUpdateExams(ids: string[], mode: 'add' | 'remove', examSlug: string, actorEmail?: string): number;
  deleteMany(ids: string[]): number;
  addReport(id: string, questionId: string, userId: string, reason: string): void;
  getSpecialtyGoalsConfig(): { defaultGoal: number; overrides: Record<string, number> };
  saveSpecialtyGoalsConfig(patch: {
    defaultGoal?: number;
    specialtyId?: string;
    goal?: number | null;
  }): { defaultGoal: number; overrides: Record<string, number> };
  getSummaryBySpecialty(filter?: QuestionListFilter): SpecialtySummaryResponse;
  invalidateSummaryCache(): void;
}

interface QuestionRow {
  id: string;
  code: string;
  specialty_id: string;
  specialty_name: string;
  subspecialty_id: string | null;
  subject_id: string | null;
  taxonomy_node_id?: string | null;
  topic: string;
  difficulty: 'Fácil' | 'Média' | 'Difícil' | null;
  board: string | null;
  year: number | null;
  stem: string;
  image_url: string | null;
  image_alt: string | null;
  image_caption: string | null;
  options_json: string;
  correct_option_id: string;
  explanation: string;
  alternative_explanations_json: string;
  status: MappedQuestionStatus;
  origin: string;
  exams: string | null;
  metadata_json: string;
  created_at: number;
  updated_at: number;
}

function mapRow(row: QuestionRow): QuestionEntity {
  let options: Array<{ id: string; letter: string; text: string }> = [];
  let alternativeExplanations: Record<string, string> = {};
  let metadata: Record<string, unknown> = {};
  let exams: string[] = [];
  try {
    options = JSON.parse(row.options_json);
  } catch {
    options = [];
  }
  try {
    alternativeExplanations = JSON.parse(row.alternative_explanations_json);
  } catch {
    alternativeExplanations = {};
  }
  try {
    metadata = JSON.parse(row.metadata_json);
  } catch {
    metadata = {};
  }
  try {
    const parsedExams = JSON.parse(row.exams || '[]');
    if (Array.isArray(parsedExams)) exams = parsedExams.map(String);
  } catch {
    exams = [];
  }

  return {
    id: row.id,
    code: row.code,
    specialtyId: row.specialty_id,
    specialtyName: row.specialty_name,
    subspecialtyId: row.subspecialty_id,
    subjectId: row.subject_id,
    taxonomyNodeId: row.taxonomy_node_id ?? null,
    topic: row.topic,
    difficulty: row.difficulty,
    board: row.board,
    year: row.year,
    stem: row.stem,
    imageUrl: row.image_url,
    imageAlt: row.image_alt,
    imageCaption: row.image_caption,
    options,
    correctOptionId: row.correct_option_id,
    explanation: row.explanation,
    alternativeExplanations,
    status: row.status,
    origin: row.origin,
    exams,
    metadata,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

const SPECIALTY_GOALS_SETTING_KEY = 'specialty_goals_config';
const SUMMARY_CACHE_TTL_MS = 15_000;

export class SqliteQuestionRepository implements QuestionRepository {
  private summaryCache = new Map<string, { expiresAt: number; data: SpecialtySummaryResponse }>();

  constructor(private readonly db: Database.Database) {}

  invalidateSummaryCache(): void {
    this.summaryCache.clear();
  }

  listExams(onlyActive = true): ExamDefinition[] {
    const where = onlyActive ? 'WHERE active = 1' : '';
    const rows = this.db
      .prepare(`SELECT slug, name, active, sort_order FROM exams ${where} ORDER BY sort_order ASC, name ASC`)
      .all() as Array<{ slug: string; name: string; active: number; sort_order: number }>;

    return rows.map((r) => ({
      slug: r.slug,
      name: r.name,
      active: Boolean(r.active),
      sortOrder: r.sort_order,
    }));
  }

  upsertBatch(
    items: NormalizedQuestionRecord[],
    mode: 'upsert' | 'skip-existing' = 'upsert'
  ): { inserted: number; updated: number; skipped: number } {
    let inserted = 0;
    let updated = 0;
    let skipped = 0;

    const checkStmt = this.db.prepare('SELECT 1 FROM questions WHERE id = ?');
    const insertSkipStmt = this.db.prepare(
      `INSERT OR IGNORE INTO questions (
        id, code, specialty_id, specialty_name, subspecialty_id, subject_id, topic,
        difficulty, board, year, stem, image_url, image_alt, image_caption,
        options_json, correct_option_id, explanation, alternative_explanations_json,
        status, origin, exams, metadata_json, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    const upsertStmt = this.db.prepare(
      `INSERT INTO questions (
        id, code, specialty_id, specialty_name, subspecialty_id, subject_id, topic,
        difficulty, board, year, stem, image_url, image_alt, image_caption,
        options_json, correct_option_id, explanation, alternative_explanations_json,
        status, origin, exams, metadata_json, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT (id) DO UPDATE SET
        code = excluded.code,
        specialty_id = excluded.specialty_id,
        specialty_name = excluded.specialty_name,
        subspecialty_id = excluded.subspecialty_id,
        subject_id = excluded.subject_id,
        topic = excluded.topic,
        difficulty = excluded.difficulty,
        board = excluded.board,
        year = excluded.year,
        stem = excluded.stem,
        image_url = excluded.image_url,
        image_alt = excluded.image_alt,
        image_caption = excluded.image_caption,
        options_json = excluded.options_json,
        correct_option_id = excluded.correct_option_id,
        explanation = excluded.explanation,
        alternative_explanations_json = excluded.alternative_explanations_json,
        status = excluded.status,
        origin = excluded.origin,
        exams = excluded.exams,
        metadata_json = excluded.metadata_json,
        updated_at = excluded.updated_at`
    );

    const tx = this.db.transaction((batch: NormalizedQuestionRecord[]) => {
      for (const q of batch) {
        const existed = Boolean(checkStmt.get(q.id));
        const params = [
          q.id,
          q.code,
          q.specialtyId,
          q.specialtyName,
          q.subspecialtyId,
          q.subjectId,
          q.topic,
          q.difficulty,
          q.board,
          q.year,
          q.stem,
          q.imageUrl,
          q.imageAlt,
          q.imageCaption,
          JSON.stringify(q.options),
          q.correctOptionId,
          q.explanation,
          JSON.stringify(q.alternativeExplanations),
          q.status,
          q.origin,
          JSON.stringify(q.exams ?? []),
          JSON.stringify(q.metadata),
          q.createdAt,
          q.updatedAt,
        ];
        if (mode === 'skip-existing') {
          if (existed) {
            skipped += 1;
          } else {
            insertSkipStmt.run(...params);
            inserted += 1;
          }
        } else {
          upsertStmt.run(...params);
          if (existed) updated += 1;
          else inserted += 1;
        }
      }
    });

    tx(items);
    this.invalidateSummaryCache();
    return { inserted, updated, skipped };
  }

  findById(id: string): QuestionEntity | null {
    const row = this.db.prepare('SELECT * FROM questions WHERE id = ?').get(id) as QuestionRow | undefined;
    return row ? mapRow(row) : null;
  }

  findByIds(ids: string[]): QuestionEntity[] {
    if (ids.length === 0) return [];
    const results = new Map<string, QuestionEntity>();
    const chunkSize = 400;
    for (let i = 0; i < ids.length; i += chunkSize) {
      const slice = ids.slice(i, i + chunkSize);
      const placeholders = slice.map(() => '?').join(',');
      const rows = this.db
        .prepare(`SELECT * FROM questions WHERE id IN (${placeholders})`)
        .all(...slice) as QuestionRow[];
      for (const r of rows) {
        results.set(r.id, mapRow(r));
      }
    }
    return ids.map((id) => results.get(id)).filter((q): q is QuestionEntity => Boolean(q));
  }

  private buildFilterClauses(filter: QuestionListFilter = {}, tablePrefix = ''): {
    clauses: string[];
    args: unknown[];
  } {
    const p = tablePrefix ? `${tablePrefix}.` : '';
    const clauses: string[] = [];
    const args: unknown[] = [];

    const statusList = (filter.statuses && filter.statuses.length > 0
      ? filter.statuses
      : filter.status && filter.status !== 'all'
      ? filter.status.split(',').map((s) => s.trim()).filter(Boolean)
      : []
    ).filter((s) => s !== 'all');
    if (statusList.length === 1) {
      clauses.push(`${p}status = ?`);
      args.push(statusList[0]);
    } else if (statusList.length > 1) {
      clauses.push(`${p}status IN (${statusList.map(() => '?').join(',')})`);
      args.push(...statusList);
    }

    // Group: Specialties (OR within group)
    const specList = (filter.specialties && filter.specialties.length > 0
      ? filter.specialties
      : filter.specialty && filter.specialty !== 'Todas' && filter.specialty !== 'all'
      ? filter.specialty.split(',').map((s) => s.trim()).filter(Boolean)
      : []
    ).filter((s) => s !== 'Todas' && s !== 'all');
    if (specList.length > 0) {
      const hasNone = specList.includes('__none__') || specList.includes('Sem especialidade');
      const regular = specList.filter((s) => s !== '__none__' && s !== 'Sem especialidade');
      const parts: string[] = [];
      if (hasNone) {
        parts.push(`(${p}specialty_id IS NULL OR TRIM(${p}specialty_id) = '')`);
      }
      if (regular.length > 0) {
        const ph = regular.map(() => '?').join(',');
        parts.push(`(${p}specialty_name IN (${ph}) OR ${p}specialty_id IN (${ph}))`);
        args.push(...regular, ...regular);
      }
      if (parts.length > 0) clauses.push(`(${parts.join(' OR ')})`);
    }

    if (filter.subspecialty && filter.subspecialty !== 'all') {
      clauses.push(`${p}subspecialty_id = ?`);
      args.push(filter.subspecialty);
    }
    if (filter.subject && filter.subject !== 'all') {
      clauses.push(`${p}subject_id = ?`);
      args.push(filter.subject);
    }

    if (filter.taxonomyNodeIds && filter.taxonomyNodeIds.length > 0) {
      const ph = filter.taxonomyNodeIds.map(() => '?').join(',');
      clauses.push(`${p}taxonomy_node_id IN (${ph})`);
      args.push(...filter.taxonomyNodeIds);
    }

    // Group: Difficulties (OR within group)
    const diffList = (filter.difficulties && filter.difficulties.length > 0
      ? filter.difficulties
      : filter.difficulty && filter.difficulty !== 'Todas' && filter.difficulty !== 'all'
      ? [filter.difficulty]
      : []
    ).filter((d) => d !== 'Todas' && d !== 'all');
    if (diffList.length > 0) {
      const hasNull = diffList.includes('null') || diffList.includes('Sem informação');
      const nonNull = diffList.filter((d) => d !== 'null' && d !== 'Sem informação');
      const parts: string[] = [];
      if (hasNull) parts.push(`${p}difficulty IS NULL`);
      if (nonNull.length > 0) {
        parts.push(`${p}difficulty IN (${nonNull.map(() => '?').join(',')})`);
        args.push(...nonNull);
      }
      if (parts.length > 0) clauses.push(`(${parts.join(' OR ')})`);
    }

    // Group: Boards (OR within group)
    const boardList = (filter.boards && filter.boards.length > 0
      ? filter.boards
      : filter.board && filter.board !== 'Todas' && filter.board !== 'all'
      ? [filter.board]
      : []
    ).filter((b) => b !== 'Todas' && b !== 'all');
    if (boardList.length > 0) {
      const hasNull = boardList.includes('null') || boardList.includes('Sem informação');
      const nonNull = boardList.filter((b) => b !== 'null' && b !== 'Sem informação');
      const parts: string[] = [];
      if (hasNull) parts.push(`${p}board IS NULL`);
      if (nonNull.length > 0) {
        parts.push(`${p}board IN (${nonNull.map(() => '?').join(',')})`);
        args.push(...nonNull);
      }
      if (parts.length > 0) clauses.push(`(${parts.join(' OR ')})`);
    }

    // Group: Years (OR within group)
    const yearList =
      filter.years && filter.years.length > 0
        ? filter.years
        : filter.year !== undefined && filter.year !== null
        ? [filter.year]
        : [];
    if (yearList.length > 0) {
      clauses.push(`${p}year IN (${yearList.map(() => '?').join(',')})`);
      args.push(...yearList);
    }

    // Group: Exams (OR within group; supports 'unclassified'/'general' and includeGeneral)
    const examList = (filter.exams && filter.exams.length > 0
      ? filter.exams
      : filter.exam && filter.exam !== 'Todas' && filter.exam !== 'all'
      ? [filter.exam]
      : []
    ).filter((e) => e !== 'Todas' && e !== 'all');

    if (examList.length > 0) {
      const wantsUnclassified =
        examList.includes('unclassified') || examList.includes('general');
      const specificExams = examList.filter((e) => e !== 'unclassified' && e !== 'general');

      const examParts: string[] = [];
      if (specificExams.length > 0) {
        const ph = specificExams.map(() => '?').join(',');
        examParts.push(
          `EXISTS (SELECT 1 FROM json_each(${p}exams) WHERE json_each.value IN (${ph}))`
        );
        args.push(...specificExams);
      }
      if (wantsUnclassified || (filter.includeGeneral && specificExams.length > 0)) {
        examParts.push(`json_array_length(COALESCE(${p}exams, '[]')) = 0`);
      }
      if (examParts.length > 0) {
        clauses.push(`(${examParts.join(' OR ')})`);
      }
    }

    if (filter.origin && filter.origin !== 'all') {
      if (filter.origin === 'ia') {
        clauses.push(`LOWER(${p}origin) IN ('ia', 'gerada por ia', 'gerada_ia', 'gerada_qrub', 'ai')`);
      } else {
        clauses.push(`${p}origin = ?`);
        args.push(filter.origin);
      }
    }

    if (filter.search && filter.search.trim()) {
      const q = `%${filter.search.trim().toLowerCase()}%`;
      clauses.push(
        `(LOWER(${p}stem) LIKE ? OR LOWER(${p}topic) LIKE ? OR LOWER(${p}specialty_name) LIKE ? OR LOWER(${p}id) LIKE ? OR LOWER(${p}code) LIKE ?)`
      );
      args.push(q, q, q, q, q);
    }

    return { clauses, args };
  }

  list(filter: QuestionListFilter = {}): { items: QuestionEntity[]; total: number } {
    const { clauses, args } = this.buildFilterClauses(filter);

    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const countRow = this.db
      .prepare(`SELECT COUNT(*) as total FROM questions ${where}`)
      .get(...args) as { total: number };

    const limit = Math.min(10000, Math.max(1, filter.limit ?? 30));
    const offset = Math.max(0, filter.offset ?? 0);

    const rows = this.db
      .prepare(`SELECT * FROM questions ${where} ORDER BY created_at DESC, id ASC LIMIT ? OFFSET ?`)
      .all(...args, limit, offset) as QuestionRow[];

    return {
      items: rows.map(mapRow),
      total: countRow.total,
    };
  }

  countAll(status?: string): number {
    if (status) {
      const row = this.db
        .prepare('SELECT COUNT(*) as total FROM questions WHERE status = ?')
        .get(status) as { total: number };
      return row.total;
    }
    const row = this.db.prepare('SELECT COUNT(*) as total FROM questions').get() as { total: number };
    return row.total;
  }

  getTaxonomySummary(onlyActive = true) {
    const where = onlyActive ? "WHERE status = 'active'" : '';
    const totalRow = this.db
      .prepare(`SELECT COUNT(*) as total FROM questions ${where}`)
      .get() as { total: number };

    const unclassifiedRow = this.db
      .prepare(
        `SELECT COUNT(*) as total FROM questions ${
          where ? `${where} AND` : 'WHERE'
        } json_array_length(COALESCE(exams, '[]')) = 0`
      )
      .get() as { total: number };

    const examDefs = this.listExams(true);
    const examCountStmt = this.db.prepare(
      `SELECT COUNT(*) as total FROM questions ${
        where ? `${where} AND` : 'WHERE'
      } EXISTS (SELECT 1 FROM json_each(COALESCE(questions.exams, '[]')) WHERE json_each.value = ?)`
    );
    const exams = examDefs.map((ex) => ({
      slug: ex.slug,
      name: ex.name,
      count: (examCountStmt.get(ex.slug) as { total: number }).total,
    }));

    const specRows = this.db
      .prepare(
        `SELECT specialty_id, specialty_name, COUNT(*) as count
         FROM questions ${where}
         GROUP BY specialty_id, specialty_name
         ORDER BY count DESC, specialty_name ASC`
      )
      .all() as Array<{ specialty_id: string; specialty_name: string; count: number }>;

    const subRows = this.db
      .prepare(
        `SELECT specialty_id, subspecialty_id, COUNT(*) as count
         FROM questions ${where ? `${where} AND` : 'WHERE'} subspecialty_id IS NOT NULL
         GROUP BY specialty_id, subspecialty_id
         ORDER BY count DESC`
      )
      .all() as Array<{ specialty_id: string; subspecialty_id: string; count: number }>;

    const subjRows = this.db
      .prepare(
        `SELECT specialty_id, subject_id, COUNT(*) as count
         FROM questions ${where ? `${where} AND` : 'WHERE'} subject_id IS NOT NULL
         GROUP BY specialty_id, subject_id
         ORDER BY count DESC`
      )
      .all() as Array<{ specialty_id: string; subject_id: string; count: number }>;

    const boardRows = this.db
      .prepare(
        `SELECT COALESCE(board, 'Sem informação') as board, COUNT(*) as count
         FROM questions ${where}
         GROUP BY COALESCE(board, 'Sem informação')
         ORDER BY count DESC`
      )
      .all() as Array<{ board: string; count: number }>;

    const yearRows = this.db
      .prepare(
        `SELECT year, COUNT(*) as count
         FROM questions ${where ? `${where} AND` : 'WHERE'} year IS NOT NULL
         GROUP BY year
         ORDER BY year DESC`
      )
      .all() as Array<{ year: number; count: number }>;

    const diffRows = this.db
      .prepare(
        `SELECT COALESCE(difficulty, 'Sem informação') as difficulty, COUNT(*) as count
         FROM questions ${where}
         GROUP BY COALESCE(difficulty, 'Sem informação')
         ORDER BY count DESC`
      )
      .all() as Array<{ difficulty: string; count: number }>;

    const subBySpec = new Map<string, Array<{ id: string; count: number }>>();
    for (const r of subRows) {
      const list = subBySpec.get(r.specialty_id) || [];
      list.push({ id: r.subspecialty_id, count: r.count });
      subBySpec.set(r.specialty_id, list);
    }

    const subjBySpec = new Map<string, Array<{ id: string; count: number }>>();
    for (const r of subjRows) {
      const list = subjBySpec.get(r.specialty_id) || [];
      list.push({ id: r.subject_id, count: r.count });
      subjBySpec.set(r.specialty_id, list);
    }

    return {
      total: totalRow.total,
      unclassifiedExamCount: unclassifiedRow.total,
      exams,
      specialties: specRows.map((s) => ({
        specialtyId: s.specialty_id,
        specialtyName: s.specialty_name,
        count: s.count,
        subspecialties: subBySpec.get(s.specialty_id) || [],
        subjects: subjBySpec.get(s.specialty_id) || [],
      })),
      boards: boardRows,
      years: yearRows,
      difficulties: diffRows,
    };
  }

  save(record: NormalizedQuestionRecord): QuestionEntity {
    this.upsertBatch([record], 'upsert');
    return this.findById(record.id)!;
  }

  bulkUpdate(
    ids: string[],
    patch: {
      status?: MappedQuestionStatus;
      specialtyId?: string;
      specialtyName?: string;
      difficulty?: 'Fácil' | 'Média' | 'Difícil' | null;
    }
  ): number {
    if (ids.length === 0) return 0;
    const sets: string[] = ['updated_at = ?'];
    const args: unknown[] = [Date.now()];

    if (patch.status !== undefined) {
      sets.push('status = ?');
      args.push(patch.status);
    }
    if (patch.specialtyId !== undefined && patch.specialtyName !== undefined) {
      sets.push('specialty_id = ?, specialty_name = ?');
      args.push(patch.specialtyId, patch.specialtyName);
    }
    if (patch.difficulty !== undefined) {
      sets.push('difficulty = ?');
      args.push(patch.difficulty);
    }

    const placeholders = ids.map(() => '?').join(',');
    const info = this.db
      .prepare(`UPDATE questions SET ${sets.join(', ')} WHERE id IN (${placeholders})`)
      .run(...args, ...ids);
    this.invalidateSummaryCache();
    return info.changes;
  }

  bulkUpdateExams(
    ids: string[],
    mode: 'add' | 'remove',
    examSlug: string,
    actorEmail?: string
  ): number {
    if (ids.length === 0) return 0;
    const slug = examSlug.trim().toLowerCase();
    const now = Date.now();
    const selectStmt = this.db.prepare('SELECT id, exams, metadata_json FROM questions WHERE id = ?');
    const updateStmt = this.db.prepare(
      'UPDATE questions SET exams = ?, metadata_json = ?, updated_at = ? WHERE id = ?'
    );

    let affected = 0;
    const tx = this.db.transaction(() => {
      for (const id of ids) {
        const row = selectStmt.get(id) as
          | { id: string; exams: string | null; metadata_json: string }
          | undefined;
        if (!row) continue;

        let current: string[] = [];
        try {
          const parsed = JSON.parse(row.exams || '[]');
          if (Array.isArray(parsed)) current = parsed.map(String);
        } catch {
          current = [];
        }

        const nextSet = new Set(current);
        if (mode === 'add') nextSet.add(slug);
        else nextSet.delete(slug);
        const nextArr = Array.from(nextSet);

        let meta: Record<string, unknown> = {};
        try {
          meta = JSON.parse(row.metadata_json || '{}');
        } catch {
          meta = {};
        }
        meta.last_exam_classification = {
          action: mode,
          exam: slug,
          by: actorEmail || 'admin',
          at: new Date(now).toISOString(),
        };

        updateStmt.run(JSON.stringify(nextArr), JSON.stringify(meta), now, id);
        affected += 1;
      }
    });

    tx();
    this.invalidateSummaryCache();
    return affected;
  }

  deleteMany(ids: string[]): number {
    if (ids.length === 0) return 0;
    const placeholders = ids.map(() => '?').join(',');
    const info = this.db
      .prepare(`DELETE FROM questions WHERE id IN (${placeholders})`)
      .run(...ids);
    this.invalidateSummaryCache();
    return info.changes;
  }

  addReport(id: string, questionId: string, userId: string, reason: string): void {
    this.db
      .prepare(
        `INSERT INTO question_reports (id, question_id, user_id, reason, status, created_at)
         VALUES (?, ?, ?, ?, 'pending', ?)`
      )
      .run(id, questionId, userId, reason, Date.now());
    this.invalidateSummaryCache();
  }

  getSpecialtyGoalsConfig(): { defaultGoal: number; overrides: Record<string, number> } {
    const row = this.db
      .prepare('SELECT value_json FROM app_settings WHERE key = ?')
      .get(SPECIALTY_GOALS_SETTING_KEY) as { value_json: string } | undefined;
    if (!row) {
      return { defaultGoal: DEFAULT_SPECIALTY_GOAL, overrides: {} };
    }
    try {
      const parsed = JSON.parse(row.value_json);
      const defaultGoal = Math.max(1, Math.round(Number(parsed?.defaultGoal) || DEFAULT_SPECIALTY_GOAL));
      const overrides: Record<string, number> = {};
      if (parsed?.overrides && typeof parsed.overrides === 'object') {
        for (const [k, v] of Object.entries(parsed.overrides as Record<string, unknown>)) {
          const num = Math.round(Number(v));
          if (Number.isFinite(num) && num >= 1) {
            overrides[k] = num;
          }
        }
      }
      return { defaultGoal, overrides };
    } catch {
      return { defaultGoal: DEFAULT_SPECIALTY_GOAL, overrides: {} };
    }
  }

  saveSpecialtyGoalsConfig(patch: {
    defaultGoal?: number;
    specialtyId?: string;
    goal?: number | null;
  }): { defaultGoal: number; overrides: Record<string, number> } {
    const current = this.getSpecialtyGoalsConfig();
    const nextDefault =
      patch.defaultGoal !== undefined && Number.isFinite(patch.defaultGoal)
        ? Math.min(5000, Math.max(1, Math.round(patch.defaultGoal)))
        : current.defaultGoal;
    const nextOverrides = { ...current.overrides };
    if (patch.specialtyId) {
      if (patch.goal === null || patch.goal === undefined) {
        delete nextOverrides[patch.specialtyId];
      } else if (Number.isFinite(patch.goal)) {
        nextOverrides[patch.specialtyId] = Math.min(5000, Math.max(1, Math.round(patch.goal)));
      }
    }

    this.db
      .prepare(
        `INSERT INTO app_settings (key, value_json, updated_at)
         VALUES (?, ?, ?)
         ON CONFLICT (key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at`
      )
      .run(
        SPECIALTY_GOALS_SETTING_KEY,
        JSON.stringify({ defaultGoal: nextDefault, overrides: nextOverrides }),
        Date.now()
      );
    this.invalidateSummaryCache();
    return { defaultGoal: nextDefault, overrides: nextOverrides };
  }

  getSummaryBySpecialty(filter: QuestionListFilter = {}): SpecialtySummaryResponse {
    const cacheKey = JSON.stringify(filter);
    const cached = this.summaryCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.data;
    }

    const { defaultGoal, overrides } = this.getSpecialtyGoalsConfig();
    const { clauses, args } = this.buildFilterClauses(filter, 'q');
    const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';

    // Check if taxonomy_nodes has area/specialty mapping
    const taxCountRow = this.db
      .prepare("SELECT COUNT(*) as c FROM taxonomy_nodes WHERE level = 'specialty' AND merged_into_id IS NULL")
      .get() as { c: number };
    const hasTaxonomy = taxCountRow.c > 0;

    // Single aggregated SQL query across questions, taxonomy_nodes (area), and pending question_reports
    const rows = this.db
      .prepare(
        `SELECT
           COALESCE(NULLIF(TRIM(q.specialty_id), ''), '__none__') AS spec_id,
           COALESCE(NULLIF(TRIM(MAX(q.specialty_name)), ''), 'Sem especialidade') AS spec_name,
           COALESCE(area_node.id, 'area-sem-area') AS area_id,
           COALESCE(area_node.display_name, 'Sem área') AS area_name,
           COALESCE(area_node.sort_order, 99) AS area_sort_order,
           COUNT(*) AS total,
           SUM(CASE WHEN q.status = 'active' THEN 1 ELSE 0 END) AS active_count,
           SUM(CASE WHEN q.status = 'draft' THEN 1 ELSE 0 END) AS draft_count,
           SUM(CASE WHEN q.status = 'review' THEN 1 ELSE 0 END) AS review_count,
           SUM(CASE WHEN q.status = 'inactive' THEN 1 ELSE 0 END) AS inactive_count,
           SUM(CASE WHEN q.status = 'archived' THEN 1 ELSE 0 END) AS archived_count,
           SUM(CASE WHEN EXISTS (
             SELECT 1 FROM question_reports qr WHERE qr.question_id = q.id AND qr.status = 'pending'
           ) THEN 1 ELSE 0 END) AS flagged_count,
           SUM(CASE WHEN q.difficulty = 'Fácil' THEN 1 ELSE 0 END) AS facil_count,
           SUM(CASE WHEN q.difficulty = 'Média' THEN 1 ELSE 0 END) AS media_count,
           SUM(CASE WHEN q.difficulty = 'Difícil' THEN 1 ELSE 0 END) AS dificil_count,
           SUM(CASE WHEN q.difficulty IS NULL THEN 1 ELSE 0 END) AS sem_info_count,
           SUM(CASE WHEN (
             SELECT COUNT(*) FROM json_each(COALESCE(q.alternative_explanations_json, '{}'))
             WHERE TRIM(CAST(json_each.value AS TEXT)) != ''
           ) >= json_array_length(COALESCE(q.options_json, '[]'))
           AND json_array_length(COALESCE(q.options_json, '[]')) > 0
           THEN 1 ELSE 0 END) AS complete_alt_count,
           SUM(CASE WHEN EXISTS (SELECT 1 FROM json_each(COALESCE(q.exams, '[]')) WHERE json_each.value = 'revalida') THEN 1 ELSE 0 END) AS exam_revalida,
           SUM(CASE WHEN EXISTS (SELECT 1 FROM json_each(COALESCE(q.exams, '[]')) WHERE json_each.value = 'enamed') THEN 1 ELSE 0 END) AS exam_enamed,
           SUM(CASE WHEN json_array_length(COALESCE(q.exams, '[]')) = 0 THEN 1 ELSE 0 END) AS exam_geral,
           SUM(CASE WHEN LOWER(q.origin) IN ('ia', 'gerada por ia', 'gerada_ia', 'gerada_qrub', 'ai') THEN 1 ELSE 0 END) AS origin_ia,
           SUM(CASE WHEN LOWER(q.origin) = 'importada' THEN 1 ELSE 0 END) AS origin_importada,
           SUM(CASE WHEN LOWER(q.origin) = 'manual' OR LOWER(q.origin) LIKE 'criada%' THEN 1 ELSE 0 END) AS origin_manual
         FROM questions q
         LEFT JOIN taxonomy_nodes spec_node
           ON spec_node.level = 'specialty'
          AND spec_node.merged_into_id IS NULL
          AND spec_node.slug = LOWER(COALESCE(NULLIF(TRIM(q.specialty_id), ''), '__none__'))
         LEFT JOIN taxonomy_nodes area_node
           ON area_node.id = spec_node.parent_id
          AND area_node.level = 'area'
          AND area_node.merged_into_id IS NULL
         ${whereSql}
         GROUP BY COALESCE(NULLIF(TRIM(q.specialty_id), ''), '__none__')
         ORDER BY total ASC, spec_name ASC`
      )
      .all(...args) as Array<{
      spec_id: string;
      spec_name: string;
      area_id: string;
      area_name: string;
      area_sort_order: number;
      total: number;
      active_count: number;
      draft_count: number;
      review_count: number;
      inactive_count: number;
      archived_count: number;
      flagged_count: number;
      facil_count: number;
      media_count: number;
      dificil_count: number;
      sem_info_count: number;
      complete_alt_count: number;
      exam_revalida: number;
      exam_enamed: number;
      exam_geral: number;
      origin_ia: number;
      origin_importada: number;
      origin_manual: number;
    }>;

    const totals: SpecialtySummaryTotals = {
      total: 0,
      active: 0,
      draft: 0,
      review: 0,
      inactive: 0,
      archived: 0,
      flagged: 0,
      byDifficulty: { facil: 0, media: 0, dificil: 0, semInfo: 0 },
      completeAltExplanationsCount: 0,
      completeAltExplanationsPct: 0,
      byExam: { revalida: 0, enamed: 0, geral: 0 },
      byOrigin: { ia: 0, importada: 0, manual: 0, other: 0 },
      goalTotal: 0,
      missingTotal: 0,
    };

    const areaMap = new Map<string, SpecialtySummaryAreaGroup>();
    const items: SpecialtySummaryRow[] = [];

    for (const r of rows) {
      const specId = r.spec_id;
      const specName = specId === '__none__' ? 'Sem especialidade' : r.spec_name;
      const goal = overrides[specId] ?? defaultGoal;
      const missing = Math.max(0, goal - r.total);
      const progressPct = goal > 0 ? Math.min(100, Math.round((r.total / goal) * 100)) : 100;
      const goalStatus: 'red' | 'yellow' | 'green' =
        r.total >= goal ? 'green' : r.total >= Math.ceil(goal * 0.5) ? 'yellow' : 'red';
      const otherOrigin = Math.max(0, r.total - r.origin_ia - r.origin_importada - r.origin_manual);

      const item: SpecialtySummaryRow = {
        specialtyId: specId,
        specialtyName: specName,
        areaId: hasTaxonomy ? r.area_id : 'all',
        areaName: hasTaxonomy ? r.area_name : 'Todas as especialidades',
        areaSortOrder: hasTaxonomy ? r.area_sort_order : 1,
        total: r.total,
        active: r.active_count,
        draft: r.draft_count,
        review: r.review_count,
        inactive: r.inactive_count,
        archived: r.archived_count,
        flagged: r.flagged_count,
        byDifficulty: {
          facil: r.facil_count,
          media: r.media_count,
          dificil: r.dificil_count,
          semInfo: r.sem_info_count,
        },
        completeAltExplanationsCount: r.complete_alt_count,
        completeAltExplanationsPct: r.total > 0 ? Math.round((r.complete_alt_count / r.total) * 100) : 0,
        byExam: {
          revalida: r.exam_revalida,
          enamed: r.exam_enamed,
          geral: r.exam_geral,
        },
        byOrigin: {
          ia: r.origin_ia,
          importada: r.origin_importada,
          manual: r.origin_manual,
          other: otherOrigin,
        },
        goal,
        missing,
        progressPct,
        goalStatus,
      };
      items.push(item);

      totals.total += item.total;
      totals.active += item.active;
      totals.draft += item.draft;
      totals.review += item.review;
      totals.inactive += item.inactive;
      totals.archived += item.archived;
      totals.flagged += item.flagged;
      totals.byDifficulty.facil += item.byDifficulty.facil;
      totals.byDifficulty.media += item.byDifficulty.media;
      totals.byDifficulty.dificil += item.byDifficulty.dificil;
      totals.byDifficulty.semInfo += item.byDifficulty.semInfo;
      totals.completeAltExplanationsCount += item.completeAltExplanationsCount;
      totals.byExam.revalida += item.byExam.revalida;
      totals.byExam.enamed += item.byExam.enamed;
      totals.byExam.geral += item.byExam.geral;
      totals.byOrigin.ia += item.byOrigin.ia;
      totals.byOrigin.importada += item.byOrigin.importada;
      totals.byOrigin.manual += item.byOrigin.manual;
      totals.byOrigin.other += item.byOrigin.other;
      totals.goalTotal += item.goal;
      totals.missingTotal += item.missing;

      const groupKey = item.areaId;
      let group = areaMap.get(groupKey);
      if (!group) {
        group = {
          areaId: item.areaId,
          areaName: item.areaName,
          areaSortOrder: item.areaSortOrder,
          subtotal: 0,
          goalSubtotal: 0,
          missingSubtotal: 0,
          specialties: [],
        };
        areaMap.set(groupKey, group);
      }
      group.subtotal += item.total;
      group.goalSubtotal += item.goal;
      group.missingSubtotal += item.missing;
      group.specialties.push(item);
    }

    totals.completeAltExplanationsPct =
      totals.total > 0 ? Math.round((totals.completeAltExplanationsCount / totals.total) * 100) : 0;

    const areas = Array.from(areaMap.values()).sort((a, b) => a.areaSortOrder - b.areaSortOrder);

    const response: SpecialtySummaryResponse = {
      defaultGoal,
      overrides,
      hasTaxonomy,
      totals,
      areas,
      items,
    };

    this.summaryCache.set(cacheKey, { expiresAt: Date.now() + SUMMARY_CACHE_TTL_MS, data: response });
    return response;
  }
}
