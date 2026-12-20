import type { NextFunction, Request, Response } from 'express';
import { getLegalConfig } from '../config/legal.js';
import type { PublicUser, RepositoryRegistry, UserEntity, UserRole } from '../repositories/index.js';
import { toPublicUser } from '../repositories/index.js';
import {
  clearSessionCookie,
  hashSessionToken,
  parseCookies,
  SESSION_COOKIE_NAME,
} from './session.js';

declare global {
  namespace Express {
    interface Request {
      authUser?: PublicUser;
      sessionTokenHash?: string;
    }
  }
}

export function enrichPublicUser(user: UserEntity, repos: RepositoryRegistry): PublicUser {
  const base = toPublicUser(user);
  const summary = repos.consents.getSummaryForUser(user.id, getLegalConfig().version);
  return { ...base, ...summary };
}

export function createAttachAuth(repos: RepositoryRegistry) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const cookies = parseCookies(req.headers.cookie);
    const rawToken = cookies[SESSION_COOKIE_NAME];
    if (!rawToken) {
      next();
      return;
    }

    const tokenHash = hashSessionToken(rawToken);
    const session = repos.sessions.findValidByTokenHash(tokenHash);
    if (!session) {
      clearSessionCookie(req, res);
      next();
      return;
    }

    const user = repos.users.findById(session.userId);
    if (!user || user.status !== 'active') {
      repos.sessions.deleteByTokenHash(tokenHash);
      clearSessionCookie(req, res);
      next();
      return;
    }

    req.authUser = enrichPublicUser(user, repos);
    req.sessionTokenHash = tokenHash;
    repos.users.touchLastActive(user.id);
    next();
  };
}

const ALLOWED_WHILE_MUST_CHANGE_PASSWORD = new Set([
  '/api/auth/me',
  '/api/auth/change-password',
  '/api/auth/logout',
  '/api/legal/config',
  '/api/errors',
]);

const ALLOWED_WHILE_TERMS_PENDING = new Set([
  '/api/auth/me',
  '/api/auth/consent',
  '/api/auth/change-password',
  '/api/auth/logout',
  '/api/legal/config',
  '/api/errors',
]);

function enforceAuthGates(req: Request, res: Response): boolean {
  if (!req.authUser) {
    res.status(401).json({ error: 'Autenticação necessária.' });
    return false;
  }

  const fullPath = req.originalUrl.split('?')[0];
  if (req.authUser.mustChangePassword && !ALLOWED_WHILE_MUST_CHANGE_PASSWORD.has(fullPath)) {
    res.status(403).json({
      error: 'Alteração de senha obrigatória antes de acessar este recurso.',
      code: 'PASSWORD_CHANGE_REQUIRED',
    });
    return false;
  }

  if (req.authUser.needsTermsAcceptance && !ALLOWED_WHILE_TERMS_PENDING.has(fullPath)) {
    res.status(403).json({
      error: 'Aceite dos Termos de Uso e Política de Privacidade obrigatório antes de acessar este recurso.',
      code: 'TERMS_ACCEPTANCE_REQUIRED',
    });
    return false;
  }

  return true;
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  if (!enforceAuthGates(req, res)) return;
  next();
}

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!enforceAuthGates(req, res)) return;
    if (!allowedRoles.includes(req.authUser!.role)) {
      res.status(403).json({ error: 'Acesso negado para o seu perfil.' });
      return;
    }
    next();
  };
}
