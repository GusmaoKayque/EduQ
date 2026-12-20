import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { enrichPublicUser, requireAuth, requireRole } from '../auth/middleware.js';
import { hashPassword } from '../auth/password.js';
import { PROJECT_ROOT } from '../config/env.js';
import type { ErrorSource, RepositoryRegistry, UserRole, UserStatus } from '../repositories/index.js';
import { isAiOriginValue } from '../repositories/sqlite/taxonomyRepository.js';
import type { TaxonomyLevel } from '../../shared/taxonomy.js';
import {
  formatSlugToLabel,
  mapDifficulty,
  mapSpecialtyName,
  mapStatus,
  normalizeExamsField,
  normalizeRawQuestion,
  SPECIALTY_DISPLAY_NAMES,
  validateQuestionPayload,
  type NormalizedQuestionRecord,
  type RawImportQuestion,
} from '../utils/questionMapper.js';

function slugify(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function escapeCsvCell(value: unknown): string {
  const s = value === null || value === undefined ? '' : String(value);
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function createAdminRouter(repos: RepositoryRegistry): express.Router {
  const router = express.Router();

  // Toda rota /api/admin/* exige autenticação e papel não-aluno
  router.use(requireAuth, requireRole('admin', 'editor', 'moderador'));

  router.get('/session-check', (req, res) => {
    res.json({ ok: true, user: req.authUser });
  });

  // 1. Dashboard
  router.get('/dashboard', (_req, res) => {
    const stats = repos.analytics.getAdminDashboard();
    res.json(stats);
  });

  function buildAdminQuestionFilter(query: express.Request['query']) {
    const search = typeof query.search === 'string' ? query.search : undefined;
    const specialty = typeof query.specialty === 'string' ? query.specialty : undefined;
    const specialties =
      typeof query.specialties === 'string' && query.specialties.trim()
        ? query.specialties.split(',').map((s) => s.trim()).filter(Boolean)
        : undefined;
    const subspecialty = typeof query.subspecialty === 'string' ? query.subspecialty : undefined;
    const subject = typeof query.subject === 'string' ? query.subject : undefined;
    const difficulty = typeof query.difficulty === 'string' ? query.difficulty : undefined;
    const board = typeof query.board === 'string' ? query.board : undefined;
    const exam = typeof query.exam === 'string' ? query.exam : undefined;
    const status = typeof query.status === 'string' ? query.status : undefined;
    const origin = typeof query.origin === 'string' ? query.origin : undefined;
    const taxonomyNodeId =
      typeof query.taxonomyNodeId === 'string' && query.taxonomyNodeId.trim()
        ? query.taxonomyNodeId.trim()
        : undefined;
    let taxonomyNodeIds: string[] | undefined;
    if (taxonomyNodeId) {
      const desc = repos.taxonomy.getDescendantNodeIds(taxonomyNodeId);
      taxonomyNodeIds = desc.length > 0 ? desc : ['__none__'];
    }
    const yearParam =
      typeof query.year === 'string' && query.year !== 'all' && query.year !== 'Todos'
        ? Number(query.year)
        : null;

    return {
      search,
      specialty,
      specialties,
      subspecialty,
      subject,
      taxonomyNodeIds,
      difficulty,
      board,
      exam,
      year: Number.isFinite(yearParam) ? yearParam : null,
      status,
      origin,
    };
  }

  // 2. Questões — Listagem, filtros e taxonomia
  router.get('/questions', (req, res) => {
    const filter = buildAdminQuestionFilter(req.query);
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(10, Number(req.query.limit) || 25));
    const offset = (page - 1) * limit;

    const result = repos.questions.list({
      ...filter,
      limit,
      offset,
    });

    res.json({
      items: result.items,
      total: result.total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(result.total / limit)),
    });
  });

  router.get('/questions/summary-by-specialty', requireRole('admin', 'editor'), (req, res) => {
    const filter = buildAdminQuestionFilter(req.query);
    const summary = repos.questions.getSummaryBySpecialty(filter);
    res.json(summary);
  });

  router.get('/questions/summary-by-specialty/export', requireRole('admin', 'editor'), (req, res) => {
    const format = req.query.format === 'json' ? 'json' : 'csv';
    const filter = buildAdminQuestionFilter(req.query);
    const summary = repos.questions.getSummaryBySpecialty(filter);

    if (format === 'json') {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="eduq-resumo-especialidades.json"');
      res.json({ exportedAtUtc: new Date().toISOString(), ...summary });
      return;
    }

    const header = [
      'area',
      'especialidade',
      'total',
      'ativas',
      'rascunho',
      'em_revisao',
      'inativas',
      'sinalizadas',
      'facil',
      'media',
      'dificil',
      'sem_info',
      'pct_explicacoes_completas',
      'revalida',
      'enamed',
      'geral',
      'ia',
      'importada',
      'meta',
      'faltam',
    ].join(',');

    const lines = summary.items.map((it) =>
      [
        escapeCsvCell(it.areaName),
        escapeCsvCell(it.specialtyName),
        escapeCsvCell(it.total),
        escapeCsvCell(it.active),
        escapeCsvCell(it.draft),
        escapeCsvCell(it.review),
        escapeCsvCell(it.inactive),
        escapeCsvCell(it.flagged),
        escapeCsvCell(it.byDifficulty.facil),
        escapeCsvCell(it.byDifficulty.media),
        escapeCsvCell(it.byDifficulty.dificil),
        escapeCsvCell(it.byDifficulty.semInfo),
        escapeCsvCell(it.completeAltExplanationsPct),
        escapeCsvCell(it.byExam.revalida),
        escapeCsvCell(it.byExam.enamed),
        escapeCsvCell(it.byExam.geral),
        escapeCsvCell(it.byOrigin.ia),
        escapeCsvCell(it.byOrigin.importada),
        escapeCsvCell(it.goal),
        escapeCsvCell(it.missing),
      ].join(',')
    );

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="eduq-resumo-especialidades.csv"');
    res.send(`\uFEFF${header}\n${lines.join('\n')}`);
  });

  router.put('/questions/specialty-goals', requireRole('admin', 'editor'), (req, res) => {
    const body = req.body ?? {};
    const defaultGoal =
      body.defaultGoal !== undefined ? Number(body.defaultGoal) : undefined;
    const specialtyId =
      typeof body.specialtyId === 'string' && body.specialtyId.trim()
        ? body.specialtyId.trim()
        : undefined;
    const goal =
      body.goal === null
        ? null
        : body.goal !== undefined
        ? Number(body.goal)
        : undefined;

    if (defaultGoal !== undefined && (!Number.isFinite(defaultGoal) || defaultGoal < 1)) {
      res.status(400).json({ error: 'Meta global inválida.' });
      return;
    }
    if (goal !== undefined && goal !== null && (!Number.isFinite(goal) || goal < 1)) {
      res.status(400).json({ error: 'Meta da especialidade inválida.' });
      return;
    }

    const saved = repos.questions.saveSpecialtyGoalsConfig({
      defaultGoal,
      specialtyId,
      goal,
    });

    repos.auditLogs.record({
      actorId: req.authUser!.id,
      actorEmail: req.authUser!.email,
      action: 'questions.specialty_goal_updated',
      targetType: 'specialty_goal',
      targetId: specialtyId || 'global',
      details: { defaultGoal, specialtyId, goal },
    });

    res.json(saved);
  });

  router.get('/questions/filters', (_req, res) => {
    const taxonomy = repos.questions.getTaxonomySummary(false);
    res.json({
      exams: taxonomy.exams,
      unclassifiedExamCount: taxonomy.unclassifiedExamCount,
      specialties: taxonomy.specialties,
      boards: taxonomy.boards,
      years: taxonomy.years,
      difficulties: taxonomy.difficulties,
      knownSpecialtyLabels: SPECIALTY_DISPLAY_NAMES,
    });
  });

  // 3. Editor de questão (criar e editar)
  router.post('/questions', requireRole('admin', 'editor'), (req, res) => {
    const body = req.body ?? {};
    const stem = typeof body.stem === 'string' ? body.stem.trim() : '';
    const rawOptions = Array.isArray(body.options) ? body.options : [];
    const correctOptionId =
      typeof body.correctOptionId === 'string' ? body.correctOptionId.trim().toLowerCase() : '';

    if (stem.length < 10) {
      res.status(400).json({ error: 'O enunciado deve ter pelo menos 10 caracteres.' });
      return;
    }
    const validated = validateQuestionPayload({ stem, options: rawOptions, correctOptionId });
    if (!validated.ok) {
      res.status(400).json({ error: validated.error });
      return;
    }
    const { options } = validated;

    const specialtyId =
      typeof body.specialtyId === 'string' && body.specialtyId.trim()
        ? body.specialtyId.trim()
        : slugify(String(body.specialtyName || 'clinica-medica'));
    const specialtyName =
      typeof body.specialtyName === 'string' && body.specialtyName.trim()
        ? body.specialtyName.trim()
        : mapSpecialtyName(specialtyId);
    const subspecialtyId =
      typeof body.subspecialtyId === 'string' && body.subspecialtyId.trim()
        ? body.subspecialtyId.trim()
        : null;
    const subjectId =
      typeof body.subjectId === 'string' && body.subjectId.trim()
        ? body.subjectId.trim()
        : null;
    const topic =
      typeof body.topic === 'string' && body.topic.trim()
        ? body.topic.trim()
        : formatSlugToLabel(subjectId || subspecialtyId, specialtyName);

    const rawOrigin = typeof body.origin === 'string' && body.origin.trim() ? body.origin.trim() : 'manual';
    const isAi = isAiOriginValue(rawOrigin);
    const status = isAi
      ? 'review'
      : mapStatus(typeof body.status === 'string' ? body.status : 'draft');
    if (status === 'active' && (!body.explanation || !String(body.explanation).trim())) {
      res.status(400).json({ error: 'Para publicar, preencha a explicação geral.' });
      return;
    }

    const validExamSlugs = new Set(repos.questions.listExams(false).map((e) => e.slug));
    const { exams } = normalizeExamsField(body.exams, validExamSlugs);

    const id = typeof body.id === 'string' && body.id.trim() ? body.id.trim() : crypto.randomUUID();
    const record: NormalizedQuestionRecord = {
      id,
      code: typeof body.code === 'string' && body.code.trim() ? body.code.trim() : `Q.${id.slice(0, 6).toUpperCase()}`,
      specialtyId,
      specialtyName,
      subspecialtyId,
      subjectId,
      topic,
      difficulty: mapDifficulty(typeof body.difficulty === 'string' ? body.difficulty : null),
      board: typeof body.board === 'string' && body.board.trim() ? body.board.trim() : null,
      year: typeof body.year === 'number' && Number.isFinite(body.year) ? Math.round(body.year) : null,
      stem,
      imageUrl: typeof body.imageUrl === 'string' && body.imageUrl.trim() ? body.imageUrl.trim() : null,
      imageAlt: typeof body.imageAlt === 'string' && body.imageAlt.trim() ? body.imageAlt.trim() : null,
      imageCaption: typeof body.imageAlt === 'string' && body.imageAlt.trim() ? body.imageAlt.trim() : null,
      options,
      correctOptionId,
      explanation: typeof body.explanation === 'string' ? body.explanation.trim() : '',
      alternativeExplanations:
        body.alternativeExplanations && typeof body.alternativeExplanations === 'object'
          ? body.alternativeExplanations
          : {},
      status,
      origin: isAi ? 'ia' : rawOrigin,
      exams,
      metadata: body.metadata && typeof body.metadata === 'object' ? body.metadata : {},
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    const saved = repos.questions.save(record);
    repos.taxonomy.syncFromQuestions();
    repos.auditLogs.record({
      actorId: req.authUser!.id,
      actorEmail: req.authUser!.email,
      action: 'question.created',
      targetType: 'question',
      targetId: saved.id,
      details: { status: saved.status, specialty: saved.specialtyName, exams: saved.exams, origin: saved.origin },
    });
    res.status(201).json({ item: saved });
  });

  router.put('/questions/:id', requireRole('admin', 'editor'), (req, res) => {
    const existing = repos.questions.findById(req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'Questão não encontrada.' });
      return;
    }

    const body = req.body ?? {};
    const stem = typeof body.stem === 'string' ? body.stem.trim() : existing.stem;
    const rawOptions = Array.isArray(body.options) ? body.options : existing.options;
    const correctOptionId =
      typeof body.correctOptionId === 'string'
        ? body.correctOptionId.trim().toLowerCase()
        : existing.correctOptionId;

    if (stem.length < 10) {
      res.status(400).json({ error: 'O enunciado deve ter pelo menos 10 caracteres.' });
      return;
    }
    const validated = validateQuestionPayload({ stem, options: rawOptions, correctOptionId });
    if (!validated.ok) {
      res.status(400).json({ error: validated.error });
      return;
    }
    const { options } = validated;

    const specialtyId =
      typeof body.specialtyId === 'string' && body.specialtyId.trim()
        ? body.specialtyId.trim()
        : existing.specialtyId;
    const specialtyName =
      typeof body.specialtyName === 'string' && body.specialtyName.trim()
        ? body.specialtyName.trim()
        : mapSpecialtyName(specialtyId);
    const subspecialtyId =
      body.subspecialtyId !== undefined
        ? body.subspecialtyId
          ? String(body.subspecialtyId).trim()
          : null
        : existing.subspecialtyId;
    const subjectId =
      body.subjectId !== undefined
        ? body.subjectId
          ? String(body.subjectId).trim()
          : null
        : existing.subjectId;
    const topic =
      typeof body.topic === 'string' && body.topic.trim()
        ? body.topic.trim()
        : existing.topic;
    const explanation =
      typeof body.explanation === 'string' ? body.explanation.trim() : existing.explanation;
    const status = mapStatus(typeof body.status === 'string' ? body.status : existing.status);

    if (status === 'active' && !explanation) {
      res.status(400).json({ error: 'Para publicar, preencha a explicação geral.' });
      return;
    }

    const validExamSlugs = new Set(repos.questions.listExams(false).map((e) => e.slug));
    const exams =
      body.exams !== undefined
        ? normalizeExamsField(body.exams, validExamSlugs).exams
        : existing.exams;

    const record: NormalizedQuestionRecord = {
      id: existing.id,
      code: typeof body.code === 'string' && body.code.trim() ? body.code.trim() : existing.code,
      specialtyId,
      specialtyName,
      subspecialtyId,
      subjectId,
      topic,
      difficulty:
        body.difficulty !== undefined
          ? mapDifficulty(body.difficulty ? String(body.difficulty) : null)
          : existing.difficulty,
      board:
        body.board !== undefined ? (body.board ? String(body.board).trim() : null) : existing.board,
      year:
        body.year !== undefined
          ? body.year && Number.isFinite(Number(body.year))
            ? Math.round(Number(body.year))
            : null
          : existing.year,
      stem,
      imageUrl:
        body.imageUrl !== undefined
          ? body.imageUrl
            ? String(body.imageUrl).trim()
            : null
          : existing.imageUrl,
      imageAlt:
        body.imageAlt !== undefined
          ? body.imageAlt
            ? String(body.imageAlt).trim()
            : null
          : existing.imageAlt,
      imageCaption:
        body.imageAlt !== undefined
          ? body.imageAlt
            ? String(body.imageAlt).trim()
            : null
          : existing.imageCaption,
      options,
      correctOptionId,
      explanation,
      alternativeExplanations:
        body.alternativeExplanations && typeof body.alternativeExplanations === 'object'
          ? body.alternativeExplanations
          : existing.alternativeExplanations,
      status,
      origin: existing.origin,
      exams,
      metadata:
        body.metadata && typeof body.metadata === 'object' ? body.metadata : existing.metadata,
      createdAt: existing.createdAt,
      updatedAt: Date.now(),
    };

    const saved = repos.questions.save(record);
    repos.auditLogs.record({
      actorId: req.authUser!.id,
      actorEmail: req.authUser!.email,
      action: 'question.updated',
      targetType: 'question',
      targetId: saved.id,
      details: { status: saved.status, exams: saved.exams },
    });
    res.json({ item: saved });
  });

  // Ações em massa
  router.post('/questions/bulk', requireRole('admin', 'editor'), (req, res) => {
    const ids = Array.isArray(req.body?.ids) ? req.body.ids.map(String) : [];
    const action = String(req.body?.action || '');

    if (ids.length === 0) {
      res.status(400).json({ error: 'Selecione ao menos uma questão.' });
      return;
    }

    let affected = 0;
    if (action === 'activate') {
      affected = repos.questions.bulkUpdate(ids, { status: 'active' });
    } else if (action === 'deactivate') {
      affected = repos.questions.bulkUpdate(ids, { status: 'inactive' });
    } else if (action === 'set_specialty') {
      const specialtyId = String(req.body?.specialtyId || '').trim();
      if (!specialtyId) {
        res.status(400).json({ error: 'Informe a especialidade.' });
        return;
      }
      affected = repos.questions.bulkUpdate(ids, {
        specialtyId,
        specialtyName: mapSpecialtyName(specialtyId),
      });
    } else if (action === 'set_difficulty') {
      const difficulty = mapDifficulty(req.body?.difficulty ? String(req.body.difficulty) : null);
      affected = repos.questions.bulkUpdate(ids, { difficulty });
    } else if (action === 'add_exam' || action === 'remove_exam') {
      const examSlug = String(req.body?.examSlug || '').trim().toLowerCase();
      const validExamSlugs = new Set(repos.questions.listExams(false).map((e) => e.slug));
      if (!validExamSlugs.has(examSlug)) {
        res.status(400).json({ error: 'Prova inválida.' });
        return;
      }
      affected = repos.questions.bulkUpdateExams(
        ids,
        action === 'add_exam' ? 'add' : 'remove',
        examSlug,
        req.authUser!.email
      );
    } else if (action === 'delete') {
      if (req.authUser!.role !== 'admin') {
        res.status(403).json({ error: 'Apenas administradores podem excluir questões em massa.' });
        return;
      }
      affected = repos.questions.deleteMany(ids);
    } else {
      res.status(400).json({ error: 'Ação em massa inválida.' });
      return;
    }

    repos.auditLogs.record({
      actorId: req.authUser!.id,
      actorEmail: req.authUser!.email,
      action: `question.bulk_${action}`,
      targetType: 'question',
      details: {
        count: ids.length,
        affected,
        ...(req.body?.examSlug ? { examSlug: String(req.body.examSlug) } : {}),
      },
    });

    res.json({ ok: true, affected });
  });

  // 4. Importar e Exportar
  router.post('/questions/import/validate', requireRole('admin', 'editor'), (req, res) => {
    const items = Array.isArray(req.body?.items) ? (req.body.items as RawImportQuestion[]) : null;
    if (!items) {
      res.status(400).json({ error: 'O payload deve conter um array "items".' });
      return;
    }

    const incomingIds = items
      .map((item) => (typeof item?.id === 'string' ? item.id.trim() : ''))
      .filter(Boolean);
    const existingSet = new Set(repos.questions.findByIds(incomingIds).map((q) => q.id));

    let validCount = 0;
    let warningCount = 0;
    let errorCount = 0;
    let duplicateCount = 0;
    const errors: Array<{ index: number; id?: string; error: string }> = [];
    const preview: Array<{
      index: number;
      id: string;
      specialty: string;
      difficulty: string;
      duplicate: boolean;
      warnings: string[];
    }> = [];

    const validExamSlugs = new Set(repos.questions.listExams(false).map((e) => e.slug));
    for (let i = 0; i < items.length; i++) {
      const raw = items[i];
      const check = normalizeRawQuestion(raw, i + 1, validExamSlugs);
      if (!check.ok) {
        errorCount += 1;
        if (errors.length < 50) {
          errors.push({
            index: i + 1,
            id: typeof raw?.id === 'string' ? raw.id : undefined,
            error: check.error,
          });
        }
        continue;
      }
      validCount += 1;
      const isDuplicate = existingSet.has(check.value.id);
      if (isDuplicate) duplicateCount += 1;
      if (check.warnings.length > 0) warningCount += 1;
      if (preview.length < 5000) {
        preview.push({
          index: i + 1,
          id: check.value.id,
          specialty: check.value.specialtyName,
          difficulty: check.value.difficulty || 'Sem informação',
          duplicate: isDuplicate,
          warnings: check.warnings,
        });
      }
    }

    res.json({
      total: items.length,
      validCount,
      warningCount,
      errorCount,
      duplicateCount,
      errors,
      preview,
    });
  });

  router.post('/questions/import/batch', requireRole('admin', 'editor'), (req, res) => {
    const items = Array.isArray(req.body?.items) ? (req.body.items as RawImportQuestion[]) : null;
    const duplicateMode = req.body?.duplicateMode === 'skip' ? 'skip-existing' : 'upsert';
    if (!items || items.length > 1000) {
      res.status(400).json({ error: 'Envie entre 1 e 1000 itens por lote.' });
      return;
    }

    const validExamSlugs = new Set(repos.questions.listExams(false).map((e) => e.slug));
    const valid: NormalizedQuestionRecord[] = [];
    let errors = 0;
    let warningsCount = 0;
    for (let i = 0; i < items.length; i++) {
      const parsed = normalizeRawQuestion(items[i], i + 1, validExamSlugs);
      if (!parsed.ok) {
        errors += 1;
        continue;
      }
      if (parsed.warnings.length > 0) warningsCount += 1;
      valid.push(parsed.value);
    }

    const result = repos.questions.upsertBatch(valid, duplicateMode);
    if (req.body?.isFinalBatch) {
      repos.auditLogs.record({
        actorId: req.authUser!.id,
        actorEmail: req.authUser!.email,
        action: 'questions.web_import',
        targetType: 'question_bank',
        details: { duplicateMode, totalInBatch: items.length, warningsCount },
      });
    }

    res.json({
      ...result,
      errors,
      warningsCount,
    });
  });

  router.get('/questions/export', (req, res) => {
    const format = req.query.format === 'csv' ? 'csv' : 'json';
    const search = typeof req.query.search === 'string' ? req.query.search : undefined;
    const specialty = typeof req.query.specialty === 'string' ? req.query.specialty : undefined;
    const difficulty = typeof req.query.difficulty === 'string' ? req.query.difficulty : undefined;
    const board = typeof req.query.board === 'string' ? req.query.board : undefined;
    const exam = typeof req.query.exam === 'string' ? req.query.exam : undefined;
    const status = typeof req.query.status === 'string' ? req.query.status : undefined;

    const { items } = repos.questions.list({
      search,
      specialty,
      difficulty,
      board,
      exam,
      status,
      limit: 10000,
      offset: 0,
    });

    repos.auditLogs.record({
      actorId: req.authUser!.id,
      actorEmail: req.authUser!.email,
      action: 'questions.exported',
      targetType: 'question_bank',
      details: { format, count: items.length },
    });

    if (format === 'csv') {
      const headers = [
        'id',
        'exams',
        'specialty_id',
        'specialty_name',
        'subspecialty_id',
        'subject_id',
        'difficulty',
        'board',
        'year',
        'status',
        'origin',
        'correct_option_id',
        'enunciado',
        'explanation',
      ];
      const lines = [
        headers.join(','),
        ...items.map((q) =>
          [
            q.id,
            q.exams.join(';'),
            q.specialtyId,
            q.specialtyName,
            q.subspecialtyId ?? '',
            q.subjectId ?? '',
            q.difficulty ?? '',
            q.board ?? '',
            q.year ?? '',
            q.status,
            q.origin,
            q.correctOptionId,
            q.stem,
            q.explanation,
          ]
            .map(escapeCsvCell)
            .join(',')
        ),
      ];
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="eduq_questoes.csv"');
      res.send(lines.join('\n'));
      return;
    }

    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="eduq_questoes.json"');
    res.send(JSON.stringify(items, null, 2));
  });

  // 5. Usuários
  router.get('/users', requireRole('admin'), (req, res) => {
    const search = typeof req.query.search === 'string' ? req.query.search : undefined;
    const role = typeof req.query.role === 'string' ? req.query.role : 'all';
    const result = repos.users.listUsers({
      search,
      role: role as 'all' | UserRole,
      limit: 100,
      offset: 0,
    });

    const usersWithStats = result.users.map((u) => ({
      ...u,
      stats: repos.analytics.getUserSummaryStats(u.id),
    }));

    res.json({
      users: usersWithStats,
      total: result.total,
    });
  });

  router.get('/users/:id', requireRole('admin'), (req, res) => {
    const user = repos.users.findById(req.params.id);
    if (!user) {
      res.status(404).json({ error: 'Usuário não encontrado.' });
      return;
    }
    const publicUser = enrichPublicUser(user, repos);
    const stats = repos.analytics.getUserSummaryStats(user.id);
    const performance = repos.analytics.getStudentPerformance(user.id);
    const consents = repos.consents.listByUser(user.id);
    res.json({ user: publicUser, stats, performance, consents });
  });

  router.patch('/users/:id', requireRole('admin'), (req, res) => {
    const targetId = req.params.id;
    const { role, status, plan } = req.body ?? {};
    const patch: { role?: UserRole; status?: UserStatus; plan?: string } = {};

    if (role !== undefined) {
      if (!['admin', 'editor', 'moderador', 'aluno'].includes(role)) {
        res.status(400).json({ error: 'Papel inválido.' });
        return;
      }
      if (targetId === req.authUser!.id && role !== 'admin') {
        res.status(400).json({ error: 'Você não pode rebaixar seu próprio papel de administrador.' });
        return;
      }
      patch.role = role;
    }

    if (status !== undefined) {
      if (!['active', 'suspended'].includes(status)) {
        res.status(400).json({ error: 'Status inválido.' });
        return;
      }
      if (targetId === req.authUser!.id && status === 'suspended') {
        res.status(400).json({ error: 'Você não pode suspender a própria conta.' });
        return;
      }
      patch.status = status;
    }

    if (typeof plan === 'string' && plan.trim()) {
      patch.plan = plan.trim();
    }

    const updated = repos.users.adminUpdateUser(targetId, patch);
    if (!updated) {
      res.status(404).json({ error: 'Usuário não encontrado.' });
      return;
    }

    if (patch.status === 'suspended') {
      repos.sessions.deleteAllForUser(targetId);
    }

    repos.auditLogs.record({
      actorId: req.authUser!.id,
      actorEmail: req.authUser!.email,
      action: 'user.updated_by_admin',
      targetType: 'user',
      targetId,
      details: patch,
    });

    res.json({ user: updated });
  });

  router.post('/users/:id/reset-password', requireRole('admin'), (req, res) => {
    const targetId = req.params.id;
    const tempPassword = typeof req.body?.tempPassword === 'string' ? req.body.tempPassword : '';
    if (tempPassword.length < 8 || tempPassword.length > 128) {
      res.status(400).json({ error: 'A senha temporária deve ter entre 8 e 128 caracteres.' });
      return;
    }

    const target = repos.users.findById(targetId);
    if (!target) {
      res.status(404).json({ error: 'Usuário não encontrado.' });
      return;
    }

    repos.users.updatePassword(targetId, hashPassword(tempPassword), true);
    repos.sessions.deleteAllForUser(targetId);

    repos.auditLogs.record({
      actorId: req.authUser!.id,
      actorEmail: req.authUser!.email,
      action: 'user.password_reset_by_admin',
      targetType: 'user',
      targetId,
    });

    res.json({ ok: true });
  });

  // 6. Saúde do sistema (somente role admin)
  router.get('/system-health', requireRole('admin'), (req, res) => {
    const reportsDir = path.join(PROJECT_ROOT, 'data', 'reports');
    const latestPath = path.join(reportsDir, 'verify-latest.json');
    const historyPath = path.join(reportsDir, 'verify-history.json');

    let latestVerify: unknown = null;
    let verifyHistory: unknown[] = [];

    try {
      if (fs.existsSync(latestPath)) {
        latestVerify = JSON.parse(fs.readFileSync(latestPath, 'utf8'));
      }
    } catch {
      latestVerify = null;
    }

    try {
      if (fs.existsSync(historyPath)) {
        const parsed = JSON.parse(fs.readFileSync(historyPath, 'utf8'));
        if (Array.isArray(parsed)) verifyHistory = parsed;
      }
    } catch {
      verifyHistory = [];
    }

    const includeResolved = req.query.includeResolved === 'true';
    const integrity = repos.analytics.runDataIntegrityChecks();
    const errors = repos.errorLogs.listGrouped(includeResolved);

    res.json({
      latestVerify,
      verifyHistory,
      integrity,
      errors,
    });
  });

  router.post('/system-health/run-checks', requireRole('admin'), (req, res) => {
    const integrity = repos.analytics.runDataIntegrityChecks();
    repos.auditLogs.record({
      actorId: req.authUser!.id,
      actorEmail: req.authUser!.email,
      action: 'system.integrity_checks_run',
      targetType: 'system',
      details: { healthy: integrity.healthy, totalQuestions: integrity.totalQuestions },
    });
    res.json({ integrity });
  });

  router.post('/system-health/errors/resolve', requireRole('admin'), (req, res) => {
    const source = req.body?.source === 'frontend' ? 'frontend' : req.body?.source === 'server' ? 'server' : null;
    const message = typeof req.body?.message === 'string' ? req.body.message : '';
    if (!source || !message) {
      res.status(400).json({ error: 'Informe source e message.' });
      return;
    }
    const updated = repos.errorLogs.markGroupResolved(source as ErrorSource, message, req.authUser!.email);
    repos.auditLogs.record({
      actorId: req.authUser!.id,
      actorEmail: req.authUser!.email,
      action: 'system.error_resolved',
      targetType: 'error_log',
      details: { source, message: message.slice(0, 120), updated },
    });
    res.json({ ok: true, updated });
  });

  // 7. Taxonomia e Mapa de Lacunas (admin e editor)
  router.get('/taxonomy/settings', requireRole('admin', 'editor'), (_req, res) => {
    res.json(repos.taxonomy.getGapConfig());
  });

  router.put('/taxonomy/settings', requireRole('admin', 'editor'), (req, res) => {
    const body = req.body ?? {};
    const saved = repos.taxonomy.saveGapConfig({
      minQuestionsPerTopic: Number(body.minQuestionsPerTopic) || 10,
      difficultyTargets: {
        facil: Number(body?.difficultyTargets?.facil ?? 30),
        media: Number(body?.difficultyTargets?.media ?? 50),
        dificil: Number(body?.difficultyTargets?.dificil ?? 20),
      },
    });
    repos.auditLogs.record({
      actorId: req.authUser!.id,
      actorEmail: req.authUser!.email,
      action: 'taxonomy.settings_updated',
      targetType: 'taxonomy',
      details: saved as unknown as Record<string, unknown>,
    });
    res.json(saved);
  });

  router.get('/taxonomy/unmapped', requireRole('admin', 'editor'), (_req, res) => {
    res.json({ items: repos.taxonomy.getUnmappedSpecialties() });
  });

  router.get('/taxonomy/duplicates', requireRole('admin', 'editor'), (req, res) => {
    const minSim = Math.min(1, Math.max(0.5, Number(req.query.minSimilarity) || 0.8));
    res.json({ items: repos.taxonomy.getDuplicateSuggestions(minSim) });
  });

  router.get('/taxonomy/gaps', requireRole('admin', 'editor'), (req, res) => {
    const exams = typeof req.query.exams === 'string' ? req.query.exams.split(',').filter(Boolean) : undefined;
    const boards = typeof req.query.boards === 'string' ? req.query.boards.split(',').filter(Boolean) : undefined;
    const difficulties = typeof req.query.difficulties === 'string' ? req.query.difficulties.split(',').filter(Boolean) : undefined;
    const includeGeneral = req.query.includeGeneral === 'true';
    const result = repos.taxonomy.getGapItems({
      exams,
      includeGeneral,
      boards,
      difficulties,
      status: typeof req.query.status === 'string' ? req.query.status : 'all',
    });
    res.json(result);
  });

  router.get('/taxonomy/gaps/export', requireRole('admin', 'editor'), (req, res) => {
    const format = req.query.format === 'json' ? 'json' : 'csv';
    const exams = typeof req.query.exams === 'string' ? req.query.exams.split(',').filter(Boolean) : undefined;
    const boards = typeof req.query.boards === 'string' ? req.query.boards.split(',').filter(Boolean) : undefined;
    const difficulties = typeof req.query.difficulties === 'string' ? req.query.difficulties.split(',').filter(Boolean) : undefined;
    const includeGeneral = req.query.includeGeneral === 'true';
    const { items, gapConfig } = repos.taxonomy.getGapItems({
      exams,
      includeGeneral,
      boards,
      difficulties,
      status: typeof req.query.status === 'string' ? req.query.status : 'all',
    });

    if (format === 'json') {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="eduq-lacunas-taxonomia.json"');
      res.json({ exportedAtUtc: new Date().toISOString(), gapConfig, items });
      return;
    }

    const header = [
      'caminho_completo',
      'nivel',
      'total_atual',
      'meta',
      'faltam',
      'status',
      'dificuldades_faltantes',
      'facil',
      'media',
      'dificil',
      'sem_info',
    ].join(',');
    const rows = items.map((it) =>
      [
        escapeCsvCell(it.fullPath),
        escapeCsvCell(it.level),
        escapeCsvCell(it.total),
        escapeCsvCell(it.target),
        escapeCsvCell(it.missing),
        escapeCsvCell(it.status),
        escapeCsvCell(it.missingDifficulties.join('; ')),
        escapeCsvCell(it.byDifficulty.facil),
        escapeCsvCell(it.byDifficulty.media),
        escapeCsvCell(it.byDifficulty.dificil),
        escapeCsvCell(it.byDifficulty.semInfo),
      ].join(',')
    );
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="eduq-lacunas-taxonomia.csv"');
    res.send(`\uFEFF${header}\n${rows.join('\n')}`);
  });

  router.post('/taxonomy/nodes', requireRole('admin', 'editor'), (req, res) => {
    const body = req.body ?? {};
    const level = body.level as TaxonomyLevel;
    const displayName = typeof body.displayName === 'string' ? body.displayName.trim() : '';
    if (!['area', 'specialty', 'subspecialty', 'subject'].includes(level) || !displayName) {
      res.status(400).json({ error: 'Informe nível válido e nome de exibição.' });
      return;
    }
    const created = repos.taxonomy.createNode({
      parentId: typeof body.parentId === 'string' && body.parentId.trim() ? body.parentId.trim() : null,
      level,
      displayName,
      slug: typeof body.slug === 'string' ? body.slug : undefined,
      sortOrder: typeof body.sortOrder === 'number' ? body.sortOrder : undefined,
    });
    repos.auditLogs.record({
      actorId: req.authUser!.id,
      actorEmail: req.authUser!.email,
      action: 'taxonomy.node_created',
      targetType: 'taxonomy_node',
      targetId: created.id,
      details: { level: created.level, displayName: created.displayName, parentId: created.parentId },
    });
    res.status(201).json({ node: created });
  });

  router.patch('/taxonomy/nodes/:id', requireRole('admin', 'editor'), (req, res) => {
    const body = req.body ?? {};
    const updated = repos.taxonomy.updateNode(req.params.id, {
      displayName: typeof body.displayName === 'string' ? body.displayName : undefined,
      sortOrder: typeof body.sortOrder === 'number' ? body.sortOrder : undefined,
      active: typeof body.active === 'boolean' ? body.active : undefined,
      parentId: body.parentId === null || typeof body.parentId === 'string' ? body.parentId : undefined,
    });
    if (!updated) {
      res.status(404).json({ error: 'Nó não encontrado.' });
      return;
    }
    repos.auditLogs.record({
      actorId: req.authUser!.id,
      actorEmail: req.authUser!.email,
      action: 'taxonomy.node_updated',
      targetType: 'taxonomy_node',
      targetId: updated.id,
      details: body,
    });
    res.json({ node: updated });
  });

  router.put('/taxonomy/specialty-area', requireRole('admin', 'editor'), (req, res) => {
    const specialtyNodeId = typeof req.body?.specialtyNodeId === 'string' ? req.body.specialtyNodeId : '';
    const areaNodeId = typeof req.body?.areaNodeId === 'string' ? req.body.areaNodeId : '';
    const updated = repos.taxonomy.mapSpecialtyToArea(specialtyNodeId, areaNodeId);
    if (!updated) {
      res.status(400).json({ error: 'Especialidade ou área inválida.' });
      return;
    }
    repos.questions.invalidateSummaryCache();
    repos.auditLogs.record({
      actorId: req.authUser!.id,
      actorEmail: req.authUser!.email,
      action: 'taxonomy.specialty_mapped',
      targetType: 'taxonomy_node',
      targetId: specialtyNodeId,
      details: { areaNodeId },
    });
    res.json({ node: updated });
  });

  router.get('/taxonomy/nodes/:id/merge-preview', requireRole('admin', 'editor'), (req, res) => {
    const targetId = typeof req.query.targetId === 'string' ? req.query.targetId : '';
    const preview = repos.taxonomy.previewMerge(req.params.id, targetId);
    if (!preview.ok) {
      res.status(400).json({ error: preview.error });
      return;
    }
    res.json(preview);
  });

  router.post('/taxonomy/nodes/merge', requireRole('admin', 'editor'), (req, res) => {
    const sourceId = typeof req.body?.sourceId === 'string' ? req.body.sourceId : '';
    const targetId = typeof req.body?.targetId === 'string' ? req.body.targetId : '';
    const result = repos.taxonomy.mergeNodes(sourceId, targetId);
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    repos.questions.invalidateSummaryCache();
    repos.auditLogs.record({
      actorId: req.authUser!.id,
      actorEmail: req.authUser!.email,
      action: 'taxonomy.nodes_merged',
      targetType: 'taxonomy_node',
      targetId,
      details: { sourceId, targetId, movedQuestions: result.movedQuestions, movedChildren: result.movedChildren },
    });
    res.json(result);
  });

  return router;
}
