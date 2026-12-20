import crypto from 'node:crypto';
import express from 'express';
import { enrichPublicUser, requireAuth } from '../auth/middleware.js';
import { clearSessionCookie } from '../auth/session.js';
import { getLegalConfig, hashConsentIp } from '../config/legal.js';
import { type RepositoryRegistry } from '../repositories/index.js';

export function createMeRouter(repos: RepositoryRegistry): express.Router {
  const router = express.Router();
  router.use(requireAuth);

  router.get('/state', (req, res) => {
    const user = req.authUser!;
    const state = repos.studentData.getSnapshot(user.id);
    res.json({ user, state });
  });

  router.get('/performance', (req, res) => {
    const exam = typeof req.query.exam === 'string' ? req.query.exam : undefined;
    const stats = repos.analytics.getStudentPerformance(req.authUser!.id, exam);
    res.json(stats);
  });

  router.patch('/preferences', (req, res) => {
    const user = req.authUser!;
    const body = req.body ?? {};
    const patch: Record<string, unknown> = {};

    if (typeof body.name === 'string' && body.name.trim().length >= 2) {
      patch.name = body.name.trim();
    }
    if (typeof body.targetExam === 'string' && body.targetExam.trim()) {
      patch.targetExam = body.targetExam.trim();
    }
    if (body.examDate === null || typeof body.examDate === 'string') {
      patch.examDate = body.examDate ? String(body.examDate).trim() : null;
    }
    if (typeof body.dailyGoal === 'number' && Number.isFinite(body.dailyGoal)) {
      patch.dailyGoal = Math.min(200, Math.max(5, Math.round(body.dailyGoal)));
    }
    if (typeof body.reminderEnabled === 'boolean') {
      patch.reminderEnabled = body.reminderEnabled;
    }
    if (typeof body.reminderTime === 'string' && /^\d{2}:\d{2}$/.test(body.reminderTime)) {
      patch.reminderTime = body.reminderTime;
    }
    if (typeof body.showTimer === 'boolean') {
      patch.showTimer = body.showTimer;
    }
    if (typeof body.fontSize === 'number' && Number.isFinite(body.fontSize)) {
      patch.fontSize = Math.min(22, Math.max(12, Math.round(body.fontSize)));
    }
    if (body.theme === 'dark' || body.theme === 'light' || body.theme === 'auto') {
      patch.theme = body.theme;
    }
    if (body.defaultCorrectionMode === 'immediate' || body.defaultCorrectionMode === 'end') {
      patch.defaultCorrectionMode = body.defaultCorrectionMode;
    }
    if (typeof body.removeErrorOnCorrect === 'boolean') {
      patch.removeErrorOnCorrect = body.removeErrorOnCorrect;
    }
    if (Array.isArray(body.selectedSpecialties)) {
      patch.selectedSpecialties = body.selectedSpecialties.map(String).slice(0, 20);
    }
    if (typeof body.hasCompletedOnboarding === 'boolean') {
      patch.hasCompletedOnboarding = body.hasCompletedOnboarding;
    }

    const updated = repos.users.updatePreferences(user.id, patch);
    if (!updated) {
      res.status(404).json({ error: 'Usuário não encontrado.' });
      return;
    }
    res.json({ user: enrichPublicUser(updated, repos) });
  });

  router.get('/privacy', (req, res) => {
    const user = req.authUser!;
    const legal = getLegalConfig();
    const summary = repos.consents.getSummaryForUser(user.id, legal.version);
    const consents = repos.consents.listByUser(user.id);
    res.json({ summary, consents, legal });
  });

  router.put('/privacy/marketing', (req, res) => {
    const user = req.authUser!;
    if (typeof req.body?.acceptMarketing !== 'boolean') {
      res.status(400).json({ error: 'Informe um valor booleano para consentimento de comunicados.' });
      return;
    }

    const legalVersion = getLegalConfig().version;
    const ipHash = hashConsentIp(req.ip || 'unknown');
    const userAgent = typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : null;

    repos.consents.record({
      userId: user.id,
      tipo: 'comunicados',
      versao: legalVersion,
      aceito: req.body.acceptMarketing,
      ipHash,
      userAgent,
    });

    repos.auditLogs.record({
      actorId: user.id,
      actorEmail: user.email,
      action: req.body.acceptMarketing ? 'privacy.marketing_opted_in' : 'privacy.marketing_revoked',
      targetType: 'user',
      targetId: user.id,
      details: { version: legalVersion },
    });

    const fullUser = repos.users.findById(user.id)!;
    const consents = repos.consents.listByUser(user.id);
    res.json({ user: enrichPublicUser(fullUser, repos), consents });
  });

  router.get('/privacy/export', (req, res) => {
    const authUser = req.authUser!;
    const fullUser = repos.users.findById(authUser.id);
    if (!fullUser) {
      res.status(404).json({ error: 'Usuário não encontrado.' });
      return;
    }

    const publicUser = enrichPublicUser(fullUser, repos);
    const snapshot = repos.studentData.getSnapshot(authUser.id);
    const examResults = repos.studentData.getAllExamResults(authUser.id);
    const consents = repos.consents.listByUser(authUser.id);
    const legal = getLegalConfig();

    const payload = {
      exportedAtUtc: new Date().toISOString(),
      legalVersion: legal.version,
      profile: {
        id: publicUser.id,
        name: publicUser.name,
        email: publicUser.email,
        role: publicUser.role,
        plan: publicUser.plan,
        createdAt: new Date(publicUser.createdAt).toISOString(),
        lastActiveAt: publicUser.lastActiveAt ? new Date(publicUser.lastActiveAt).toISOString() : null,
      },
      goalsAndPreferences: {
        targetExam: publicUser.targetExam,
        examDate: publicUser.examDate,
        dailyGoal: publicUser.dailyGoal,
        selectedSpecialties: publicUser.selectedSpecialties,
        reminderEnabled: publicUser.reminderEnabled,
        reminderTime: publicUser.reminderTime,
        theme: publicUser.theme,
        fontSize: publicUser.fontSize,
        defaultCorrectionMode: publicUser.defaultCorrectionMode,
        removeErrorOnCorrect: publicUser.removeErrorOnCorrect,
      },
      consents,
      answers: Object.values(snapshot.answers),
      favorites: snapshot.favorites,
      flagged: snapshot.flagged,
      errorNotebookIds: snapshot.errorIds,
      notes: snapshot.notes,
      examResults,
    };

    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="eduq-meus-dados.json"');
    res.json(payload);
  });

  router.delete('/account', (req, res) => {
    const authUser = req.authUser!;
    const confirmEmail = typeof req.body?.confirmEmail === 'string' ? req.body.confirmEmail.trim().toLowerCase() : '';
    if (!confirmEmail || confirmEmail !== authUser.email.toLowerCase()) {
      res.status(400).json({ error: 'Confirme digitando exatamente o seu e-mail para excluir a conta.' });
      return;
    }

    const deleted = repos.users.deleteAccountAndPersonalData(authUser.id);
    if (!deleted) {
      res.status(404).json({ error: 'Usuário não encontrado.' });
      return;
    }

    repos.auditLogs.record({
      actorId: null,
      actorEmail: null,
      action: 'privacy.account_deleted',
      targetType: 'user',
    });

    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  router.post('/answers', (req, res) => {
    const user = req.authUser!;
    const { questionId, selectedLetter, isCorrect, timeSpentSeconds } = req.body ?? {};
    if (typeof questionId !== 'string' || !questionId || typeof selectedLetter !== 'string') {
      res.status(400).json({ error: 'Dados da resposta inválidos.' });
      return;
    }
    repos.studentData.upsertAnswer(
      user.id,
      {
        questionId,
        selectedLetter: selectedLetter.toUpperCase(),
        isCorrect: Boolean(isCorrect),
        timeSpentSeconds: Math.max(0, Math.round(Number(timeSpentSeconds) || 0)),
        answeredAt: Date.now(),
      },
      user.removeErrorOnCorrect
    );
    res.json({ ok: true });
  });

  router.post('/favorites/:questionId', (req, res) => {
    const active = repos.studentData.toggleFavorite(req.authUser!.id, req.params.questionId);
    res.json({ active });
  });

  router.post('/flagged/:questionId', (req, res) => {
    const active = repos.studentData.toggleFlagged(req.authUser!.id, req.params.questionId);
    res.json({ active });
  });

  router.post('/errors/:questionId', (req, res) => {
    repos.studentData.addError(req.authUser!.id, req.params.questionId);
    res.json({ ok: true });
  });

  router.delete('/errors/:questionId', (req, res) => {
    repos.studentData.removeError(req.authUser!.id, req.params.questionId);
    res.json({ ok: true });
  });

  router.put('/notes', (req, res) => {
    const { questionId, title, content } = req.body ?? {};
    if (typeof questionId !== 'string' || !questionId || typeof content !== 'string' || !content.trim()) {
      res.status(400).json({ error: 'Conteúdo da anotação obrigatório.' });
      return;
    }
    const note = repos.studentData.upsertNote(req.authUser!.id, {
      id: `note-${crypto.randomUUID()}`,
      questionId,
      title: typeof title === 'string' && title.trim() ? title.trim() : 'Questão',
      content: content.trim(),
    });
    res.json({ note });
  });

  router.delete('/notes/:noteId', (req, res) => {
    repos.studentData.deleteNote(req.authUser!.id, req.params.noteId);
    res.json({ ok: true });
  });

  router.post('/exams', (req, res) => {
    const { id, config, questionIds, answers, elapsedSeconds, finishedAt } = req.body ?? {};
    if (!Array.isArray(questionIds) || typeof answers !== 'object' || answers === null) {
      res.status(400).json({ error: 'Dados do simulado inválidos.' });
      return;
    }
    repos.studentData.saveExamResult(req.authUser!.id, {
      id: typeof id === 'string' && id ? id : `exam-${crypto.randomUUID()}`,
      config: config ?? {},
      questionIds: questionIds.map(String),
      answers,
      elapsedSeconds: Math.max(0, Math.round(Number(elapsedSeconds) || 0)),
      finishedAt: Number(finishedAt) || Date.now(),
    });
    res.json({ ok: true });
  });

  return router;
}
