import crypto from 'node:crypto';
import express from 'express';
import { hashPassword, verifyPassword } from '../auth/password.js';
import { LoginRateLimiter } from '../auth/rateLimiter.js';
import {
  clearSessionCookie,
  generateSessionToken,
  SESSION_TTL_MS,
  setSessionCookie,
} from '../auth/session.js';
import { requireAuth, enrichPublicUser } from '../auth/middleware.js';
import { getLegalConfig, hashConsentIp } from '../config/legal.js';
import { type RepositoryRegistry } from '../repositories/index.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function createAuthRouter(repos: RepositoryRegistry): express.Router {
  const router = express.Router();
  const accountLimiter = new LoginRateLimiter(8, 15 * 60 * 1000);
  const ipLimiter = new LoginRateLimiter(30, 15 * 60 * 1000);

  router.get('/me', (req, res) => {
    if (!req.authUser) {
      res.json({ authenticated: false, user: null, state: null });
      return;
    }
    const state = repos.studentData.getSnapshot(req.authUser.id);
    res.json({ authenticated: true, user: req.authUser, state });
  });

  router.post('/register', (req, res) => {
    const ip = req.ip || 'unknown';
    if (ipLimiter.isBlocked(`reg:${ip}`)) {
      res.status(429).json({ error: 'Muitas tentativas. Aguarde alguns minutos e tente novamente.' });
      return;
    }

    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const rawEmail = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const examDate = typeof req.body?.examDate === 'string' && req.body.examDate.trim() ? req.body.examDate.trim() : null;
    const targetExam = typeof req.body?.targetExam === 'string' && req.body.targetExam.trim()
      ? req.body.targetExam.trim()
      : 'ainda-nao-sei';

    if (name.length < 2 || name.length > 100) {
      res.status(400).json({ error: 'Informe um nome válido.' });
      return;
    }
    if (!EMAIL_RE.test(rawEmail)) {
      res.status(400).json({ error: 'Informe um e-mail válido.' });
      return;
    }
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'A senha deve ter pelo menos 8 caracteres.' });
      return;
    }
    if (req.body?.acceptTerms !== true) {
      res.status(400).json({
        error: 'Você precisa aceitar os Termos de Uso e a Política de Privacidade para criar sua conta.',
      });
      return;
    }
    const acceptMarketing = req.body?.acceptMarketing === true;

    ipLimiter.recordFailure(`reg:${ip}`);

    const existing = repos.users.findByEmail(rawEmail);
    if (existing) {
      res.status(409).json({ error: 'Não foi possível concluir o cadastro com este e-mail.' });
      return;
    }

    const user = repos.users.create({
      id: `usr-${crypto.randomUUID()}`,
      email: rawEmail,
      name,
      role: 'aluno', // Todo novo cadastro entra obrigatoriamente como aluno
      passwordHash: hashPassword(password),
      mustChangePassword: false,
      plan: 'Plano Gratuito',
      targetExam,
      examDate,
    });

    const legalVersion = getLegalConfig().version;
    const ipHash = hashConsentIp(ip);
    const userAgent = typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : null;
    const nowMs = Date.now();
    repos.consents.record({
      userId: user.id,
      tipo: 'termos_privacidade',
      versao: legalVersion,
      aceito: true,
      ipHash,
      userAgent,
      createdAtMs: nowMs,
    });
    repos.consents.record({
      userId: user.id,
      tipo: 'comunicados',
      versao: legalVersion,
      aceito: acceptMarketing,
      ipHash,
      userAgent,
      createdAtMs: nowMs,
    });

    const { rawToken, tokenHash } = generateSessionToken();
    repos.sessions.create({
      id: `ses-${crypto.randomUUID()}`,
      tokenHash,
      userId: user.id,
      expiresAt: Date.now() + SESSION_TTL_MS,
      createdAt: Date.now(),
    });

    setSessionCookie(req, res, rawToken);
    const publicUser = enrichPublicUser(user, repos);
    const state = repos.studentData.getSnapshot(user.id);
    res.status(201).json({ user: publicUser, state });
  });

  router.post('/login', (req, res) => {
    const ip = req.ip || 'unknown';
    const rawEmail = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const accountKey = `login:${ip}:${rawEmail || 'empty'}`;
    const ipKey = `login-ip:${ip}`;

    if (accountLimiter.isBlocked(accountKey) || ipLimiter.isBlocked(ipKey)) {
      res.status(429).json({ error: 'Muitas tentativas de login. Aguarde alguns minutos e tente novamente.' });
      return;
    }

    if (!EMAIL_RE.test(rawEmail) || !password) {
      accountLimiter.recordFailure(accountKey);
      ipLimiter.recordFailure(ipKey);
      res.status(401).json({ error: 'E-mail ou senha inválidos.' });
      return;
    }

    const user = repos.users.findByEmail(rawEmail);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      accountLimiter.recordFailure(accountKey);
      ipLimiter.recordFailure(ipKey);
      res.status(401).json({ error: 'E-mail ou senha inválidos.' });
      return;
    }

    if (user.status !== 'active') {
      res.status(403).json({ error: 'Não foi possível acessar esta conta.' });
      return;
    }

    accountLimiter.reset(accountKey);
    ipLimiter.reset(ipKey);

    const { rawToken, tokenHash } = generateSessionToken();
    repos.sessions.create({
      id: `ses-${crypto.randomUUID()}`,
      tokenHash,
      userId: user.id,
      expiresAt: Date.now() + SESSION_TTL_MS,
      createdAt: Date.now(),
    });
    repos.users.touchLastActive(user.id);

    setSessionCookie(req, res, rawToken);
    const publicUser = enrichPublicUser(user, repos);
    const state = repos.studentData.getSnapshot(user.id);
    res.json({ user: publicUser, state });
  });

  router.post('/logout', (req, res) => {
    if (req.sessionTokenHash) {
      repos.sessions.deleteByTokenHash(req.sessionTokenHash);
    }
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  router.post('/change-password', requireAuth, (req, res) => {
    const authUser = req.authUser!;
    const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

    if (!currentPassword || newPassword.length < 8 || newPassword.length > 128) {
      res.status(400).json({ error: 'A nova senha deve ter entre 8 e 128 caracteres.' });
      return;
    }
    if (currentPassword === newPassword) {
      res.status(400).json({ error: 'A nova senha deve ser diferente da senha atual.' });
      return;
    }

    const fullUser = repos.users.findById(authUser.id);
    if (!fullUser || !verifyPassword(currentPassword, fullUser.passwordHash)) {
      res.status(401).json({ error: 'Senha atual incorreta.' });
      return;
    }

    repos.users.updatePassword(fullUser.id, hashPassword(newPassword), false);
    repos.auditLogs.record({
      actorId: fullUser.id,
      actorEmail: fullUser.email,
      action: 'auth.password_changed',
      targetType: 'user',
      targetId: fullUser.id,
    });

    const updated = enrichPublicUser(repos.users.findById(fullUser.id)!, repos);
    res.json({ user: updated });
  });

  router.post('/consent', requireAuth, (req, res) => {
    const authUser = req.authUser!;
    if (req.body?.acceptTerms !== true) {
      res.status(400).json({
        error: 'É necessário aceitar os Termos de Uso e a Política de Privacidade para continuar.',
      });
      return;
    }

    const legalVersion = getLegalConfig().version;
    const ipHash = hashConsentIp(req.ip || 'unknown');
    const userAgent = typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : null;
    const nowMs = Date.now();

    repos.consents.record({
      userId: authUser.id,
      tipo: 'termos_privacidade',
      versao: legalVersion,
      aceito: true,
      ipHash,
      userAgent,
      createdAtMs: nowMs,
    });

    if (typeof req.body?.acceptMarketing === 'boolean') {
      repos.consents.record({
        userId: authUser.id,
        tipo: 'comunicados',
        versao: legalVersion,
        aceito: req.body.acceptMarketing,
        ipHash,
        userAgent,
        createdAtMs: nowMs,
      });
    }

    repos.auditLogs.record({
      actorId: authUser.id,
      actorEmail: authUser.email,
      action: 'auth.consent_accepted',
      targetType: 'user',
      targetId: authUser.id,
      details: { version: legalVersion },
    });

    const refreshed = enrichPublicUser(repos.users.findById(authUser.id)!, repos);
    res.json({ user: refreshed });
  });

  return router;
}
