import crypto from 'node:crypto';
import express from 'express';
import { requireAuth } from '../auth/middleware.js';
import type { TaxonomyBreadcrumbItem } from '../../shared/taxonomy.js';
import type { QuestionEntity, QuestionListFilter, RepositoryRegistry } from '../repositories/index.js';

export function toClientQuestion(q: QuestionEntity, breadcrumb?: TaxonomyBreadcrumbItem[]) {
  return {
    id: q.id,
    code: q.code,
    specialtyId: q.specialtyId,
    specialty: q.specialtyName,
    subspecialtyId: q.subspecialtyId,
    subjectId: q.subjectId,
    taxonomyNodeId: q.taxonomyNodeId ?? null,
    breadcrumb: breadcrumb && breadcrumb.length > 0 ? breadcrumb : undefined,
    topic: q.topic,
    difficulty: q.difficulty,
    board: q.board,
    year: q.year,
    stem: q.stem,
    image: q.imageUrl || undefined,
    imageAlt: q.imageAlt || undefined,
    imageCaption: q.imageCaption || undefined,
    options: q.options.map((opt) => ({
      letter: opt.letter.toUpperCase(),
      text: opt.text,
      wrongReason: q.alternativeExplanations[opt.id.toLowerCase()] || undefined,
    })),
    correctLetter: q.correctOptionId.toUpperCase(),
    communityAccuracy: null as number | null,
    explanation: q.explanation,
    alternativeExplanations: q.alternativeExplanations,
    status: q.status,
    origin: q.origin,
    exams: q.exams,
    metadata: q.metadata,
  };
}

function parseCsvList(val: unknown): string[] | undefined {
  if (typeof val !== 'string' || !val.trim()) return undefined;
  const arr = val
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s && s !== 'Todas' && s !== 'Todos' && s !== 'all');
  return arr.length > 0 ? arr : undefined;
}

function buildFilterFromQuery(
  query: express.Request['query'],
  repos?: RepositoryRegistry
): QuestionListFilter {
  const specialties = parseCsvList(query.specialties) || parseCsvList(query.specialty);
  const difficulties = parseCsvList(query.difficulties) || parseCsvList(query.difficulty);
  const boards = parseCsvList(query.boards) || parseCsvList(query.board);
  const exams = parseCsvList(query.exams) || parseCsvList(query.exam);
  const yearStrings = parseCsvList(query.years) || parseCsvList(query.year);
  const years = yearStrings
    ? yearStrings.map(Number).filter((n) => Number.isFinite(n))
    : undefined;

  let taxonomyNodeIds: string[] | undefined;
  if (typeof query.taxonomyNodeId === 'string' && query.taxonomyNodeId.trim() && repos) {
    const desc = repos.taxonomy.getDescendantNodeIds(query.taxonomyNodeId.trim());
    taxonomyNodeIds = desc.length > 0 ? desc : ['__none__'];
  }

  return {
    status: 'active',
    search: typeof query.search === 'string' ? query.search : undefined,
    specialties,
    taxonomyNodeIds,
    difficulties,
    boards,
    years: years && years.length > 0 ? years : undefined,
    exams,
    includeGeneral: query.includeGeneral === 'true',
  };
}

export function createQuestionsRouter(repos: RepositoryRegistry): express.Router {
  const router = express.Router();
  router.use(requireAuth);

  router.get('/summary', (_req, res) => {
    const summary = repos.questions.getTaxonomySummary(true);
    res.json(summary);
  });

  router.get('/', (req, res) => {
    const filter = buildFilterFromQuery(req.query, repos);
    const onlyUnanswered = req.query.onlyUnanswered === 'true';
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 30));
    const offset = Math.max(0, Number(req.query.offset) || 0);

    if (!onlyUnanswered) {
      const result = repos.questions.list({ ...filter, limit, offset });
      res.json({
        items: result.items.map((q) => toClientQuestion(q, repos.taxonomy.getBreadcrumb(q.taxonomyNodeId))),
        total: result.total,
      });
      return;
    }

    const snapshot = repos.studentData.getSnapshot(req.authUser!.id);
    const answeredSet = new Set(Object.keys(snapshot.answers));
    const all = repos.questions.list({ ...filter, limit: 10000, offset: 0 });
    const filtered = all.items.filter((q) => !answeredSet.has(q.id));
    res.json({
      items: filtered.slice(offset, offset + limit).map((q) => toClientQuestion(q, repos.taxonomy.getBreadcrumb(q.taxonomyNodeId))),
      total: filtered.length,
    });
  });

  router.get('/queue', (req, res) => {
    const filter = buildFilterFromQuery(req.query, repos);
    const onlyUnanswered = req.query.onlyUnanswered === 'true';
    const all = repos.questions.list({ ...filter, limit: 10000, offset: 0 });

    let items = all.items;
    if (onlyUnanswered) {
      const snapshot = repos.studentData.getSnapshot(req.authUser!.id);
      const answeredSet = new Set(Object.keys(snapshot.answers));
      items = items.filter((q) => !answeredSet.has(q.id));
    }

    res.json({ ids: items.map((q) => q.id) });
  });

  router.get('/random', (_req, res) => {
    const result = repos.questions.list({ status: 'active', limit: 10000, offset: 0 });
    if (result.items.length === 0) {
      res.status(404).json({ error: 'Nenhuma questão disponível.' });
      return;
    }
    const rnd = result.items[Math.floor(Math.random() * result.items.length)];
    res.json({ question: toClientQuestion(rnd, repos.taxonomy.getBreadcrumb(rnd.taxonomyNodeId)) });
  });

  router.post('/by-ids', (req, res) => {
    const ids = Array.isArray(req.body?.ids) ? req.body.ids.map(String).slice(0, 500) : [];
    const found = repos.questions.findByIds(ids);
    res.json({
      items: found.map((q) => toClientQuestion(q, repos.taxonomy.getBreadcrumb(q.taxonomyNodeId))),
    });
  });

  router.post('/exam-pool', (req, res) => {
    const body = req.body ?? {};
    const specialties = Array.isArray(body.specialties)
      ? body.specialties.map(String).filter(Boolean)
      : typeof body.specialty === 'string' && body.specialty
      ? [body.specialty]
      : undefined;
    const boards = Array.isArray(body.boards)
      ? body.boards.map(String).filter(Boolean)
      : typeof body.board === 'string' && body.board
      ? [body.board]
      : undefined;
    const difficulties = Array.isArray(body.difficulties)
      ? body.difficulties.map(String).filter(Boolean)
      : undefined;
    const exams = Array.isArray(body.exams)
      ? body.exams.map(String).filter(Boolean)
      : typeof body.exam === 'string' && body.exam && body.exam !== 'all'
      ? [body.exam]
      : undefined;
    const years = Array.isArray(body.years)
      ? body.years.map(Number).filter((n: number) => Number.isFinite(n))
      : typeof body.year === 'number'
      ? [body.year]
      : undefined;
    const includeGeneral = Boolean(body.includeGeneral);
    const count = Math.min(100, Math.max(1, Number(body.count) || 10));
    const dryRun = Boolean(body.dryRun);

    let taxonomyNodeIds: string[] | undefined;
    if (typeof body.taxonomyNodeId === 'string' && body.taxonomyNodeId.trim()) {
      const desc = repos.taxonomy.getDescendantNodeIds(body.taxonomyNodeId.trim());
      taxonomyNodeIds = desc.length > 0 ? desc : ['__none__'];
    }

    const filter: QuestionListFilter = {
      status: 'active',
      specialties: body.type === 'especialidade' || body.type === 'personalizado' ? specialties : undefined,
      taxonomyNodeIds,
      boards: body.type === 'banca' || body.type === 'personalizado' ? boards : undefined,
      years: body.type === 'banca' || body.type === 'personalizado' ? years : undefined,
      difficulties: body.type === 'personalizado' ? difficulties : undefined,
      exams,
      includeGeneral,
      limit: 10000,
      offset: 0,
    };

    const result = repos.questions.list(filter);
    const availableCount = result.total;

    if (dryRun) {
      res.json({ availableCount, items: [] });
      return;
    }

    const pool = [...result.items];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }

    const chosen = pool.slice(0, Math.min(count, pool.length));
    res.json({
      availableCount,
      items: chosen.map((q) => toClientQuestion(q, repos.taxonomy.getBreadcrumb(q.taxonomyNodeId))),
    });
  });

  router.post('/:id/report', (req, res) => {
    const questionId = req.params.id;
    const reason =
      typeof req.body?.reason === 'string' && req.body.reason.trim()
        ? req.body.reason.trim()
        : 'Reportada pelo aluno durante a revisão';

    const dbQuestion = repos.questions.findById(questionId);
    if (!dbQuestion) {
      res.status(404).json({ error: 'Questão não encontrada.' });
      return;
    }

    const reportId = `rep-${crypto.randomUUID()}`;
    repos.questions.addReport(reportId, questionId, req.authUser!.id, reason);
    repos.auditLogs.record({
      actorId: req.authUser!.id,
      actorEmail: req.authUser!.email,
      action: 'question.reported',
      targetType: 'question',
      targetId: questionId,
      details: { reason, reportId },
    });
    res.json({ ok: true, reportId });
  });

  return router;
}
