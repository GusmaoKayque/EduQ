import express from 'express';
import { requireAuth } from '../auth/middleware.js';
import type { RepositoryRegistry } from '../repositories/index.js';
import { toClientQuestion } from './questions.js';

function parseCsvList(val: unknown): string[] | undefined {
  if (typeof val !== 'string' || !val.trim()) return undefined;
  const arr = val
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s && s !== 'Todas' && s !== 'Todos' && s !== 'all');
  return arr.length > 0 ? arr : undefined;
}

export function createTaxonomyRouter(repos: RepositoryRegistry): express.Router {
  const router = express.Router();
  router.use(requireAuth);

  // Full tree (student stats for everyone, admin stats only for admin/editor)
  router.get('/tree', (req, res) => {
    const user = req.authUser!;
    const isAdminOrEditor = user.role === 'admin' || user.role === 'editor';
    const wantAdminStats = isAdminOrEditor && req.query.includeAdminStats !== 'false';

    const exams = parseCsvList(req.query.exams) || parseCsvList(req.query.exam);
    const boards = parseCsvList(req.query.boards) || parseCsvList(req.query.board);
    const difficulties = parseCsvList(req.query.difficulties) || parseCsvList(req.query.difficulty);
    const includeGeneral = req.query.includeGeneral === 'true';
    const origin = typeof req.query.origin === 'string' && req.query.origin !== 'all' ? req.query.origin : undefined;

    // Students only see active questions in tree; admin/editor can pass status=all/draft/etc.
    const rawStatus = typeof req.query.status === 'string' ? req.query.status : undefined;
    const status = isAdminOrEditor ? rawStatus || 'all' : 'active';
    const includeInactive = isAdminOrEditor && req.query.includeInactive === 'true';

    const result = repos.taxonomy.getTree({
      exams,
      includeGeneral,
      boards,
      difficulties,
      status,
      origin,
      userId: user.id,
      includeAdminStats: wantAdminStats,
      includeInactive,
    });

    res.json({
      tree: result.tree,
      totalQuestions: result.totalQuestions,
      gapConfig: wantAdminStats ? result.gapConfig : undefined,
    });
  });

  // Questions of a node (including descendants) — also prepares for future daily trail
  router.get('/nodes/:id/questions', (req, res) => {
    const user = req.authUser!;
    const isAdminOrEditor = user.role === 'admin' || user.role === 'editor';
    const nodeIds = repos.taxonomy.getDescendantNodeIds(req.params.id);
    if (nodeIds.length === 0) {
      res.status(404).json({ error: 'Nó de taxonomia não encontrado.' });
      return;
    }

    const exams = parseCsvList(req.query.exams) || parseCsvList(req.query.exam);
    const boards = parseCsvList(req.query.boards) || parseCsvList(req.query.board);
    const difficulties = parseCsvList(req.query.difficulties) || parseCsvList(req.query.difficulty);
    const includeGeneral = req.query.includeGeneral === 'true';
    const onlyUnanswered = req.query.onlyUnanswered === 'true';
    const rawStatus = typeof req.query.status === 'string' ? req.query.status : undefined;
    const status = isAdminOrEditor ? rawStatus || 'all' : 'active';
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 30));
    const offset = Math.max(0, Number(req.query.offset) || 0);

    const listRes = repos.questions.list({
      status,
      taxonomyNodeIds: nodeIds,
      exams,
      includeGeneral,
      boards,
      difficulties,
      search: typeof req.query.search === 'string' ? req.query.search : undefined,
      limit: onlyUnanswered ? 10000 : limit,
      offset: onlyUnanswered ? 0 : offset,
    });

    let items = listRes.items;
    let total = listRes.total;
    if (onlyUnanswered) {
      const snap = repos.studentData.getSnapshot(user.id);
      const answered = new Set(Object.keys(snap.answers));
      items = items.filter((q) => !answered.has(q.id));
      total = items.length;
      items = items.slice(offset, offset + limit);
    }

    const breadcrumb = repos.taxonomy.getBreadcrumb(req.params.id);
    res.json({
      nodeId: repos.taxonomy.resolveActiveNodeId(req.params.id),
      breadcrumb,
      items: items.map((q) => toClientQuestion(q, repos.taxonomy.getBreadcrumb(q.taxonomyNodeId))),
      total,
    });
  });

  return router;
}
