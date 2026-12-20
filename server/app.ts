import express, { type NextFunction, type Request, type Response } from 'express';
import { createAttachAuth } from './auth/middleware.js';
import { getLegalConfig } from './config/legal.js';
import type { RepositoryRegistry } from './repositories/index.js';
import { createAdminRouter } from './routes/admin.js';
import { createAuthRouter } from './routes/auth.js';
import { createErrorsRouter } from './routes/errors.js';
import { createMeRouter } from './routes/me.js';
import { createQuestionsRouter } from './routes/questions.js';
import { createTaxonomyRouter } from './routes/taxonomy.js';

export function createApp(repos: RepositoryRegistry): express.Express {
  const app = express();

  app.set('trust proxy', 1);
  app.use(express.json({ limit: '15mb' }));
  app.use(['/api', '/admin'], (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.setHeader('Pragma', 'no-cache');
    next();
  });
  app.use(createAttachAuth(repos));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/legal/config', (_req, res) => {
    res.json(getLegalConfig());
  });

  app.use('/api/auth', createAuthRouter(repos));
  app.use('/api/me', createMeRouter(repos));
  app.use('/api/questions', createQuestionsRouter(repos));
  app.use('/api/taxonomy', createTaxonomyRouter(repos));
  app.use('/api/errors', createErrorsRouter(repos));
  app.use('/api/admin', createAdminRouter(repos));

  // Server-side protection for /admin and /admin/* routes
  app.use('/admin', (req, res, next) => {
    if (!req.authUser) {
      if (req.accepts('html') && !req.path.startsWith('/api/')) {
        const nextUrl = encodeURIComponent(req.originalUrl || '/admin');
        res.redirect(302, `/?next=${nextUrl}`);
        return;
      }
      res.status(401).json({ error: 'Autenticação necessária.' });
      return;
    }

    if (req.authUser.mustChangePassword) {
      if (req.accepts('html') && !req.path.startsWith('/api/')) {
        const nextUrl = encodeURIComponent(req.originalUrl || '/admin');
        res.redirect(302, `/?next=${nextUrl}`);
        return;
      }
      res.status(403).json({
        error: 'Alteração de senha obrigatória antes de acessar este recurso.',
        code: 'PASSWORD_CHANGE_REQUIRED',
      });
      return;
    }

    if (req.authUser.needsTermsAcceptance) {
      if (req.accepts('html') && !req.path.startsWith('/api/')) {
        const nextUrl = encodeURIComponent(req.originalUrl || '/admin');
        res.redirect(302, `/?next=${nextUrl}`);
        return;
      }
      res.status(403).json({
        error: 'Aceite dos Termos de Uso e Política de Privacidade obrigatório antes de acessar este recurso.',
        code: 'TERMS_ACCEPTANCE_REQUIRED',
      });
      return;
    }

    if (!['admin', 'editor', 'moderador'].includes(req.authUser.role)) {
      if (req.accepts('html') && !req.path.startsWith('/api/')) {
        res.status(403).send(
          '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>403 — Acesso negado</title></head><body style="font-family:sans-serif;background:#0d0033;color:#fff;padding:40px"><h1>403 — Acesso negado</h1><p>Sua conta não possui permissão para acessar /admin.</p><a href="/" style="color:#c77dff">Voltar ao app do aluno</a></body></html>'
        );
        return;
      }
      res.status(403).json({ error: 'Acesso negado para o seu perfil.' });
      return;
    }

    next();
  });

  return app;
}

export function attachServerErrorHandler(app: express.Express, repos: RepositoryRegistry): void {
  app.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
    const msg = err instanceof Error ? err.message : 'Erro interno do servidor.';
    const stack = err instanceof Error ? err.stack : null;
    const ua = typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : null;

    try {
      repos.errorLogs.record({
        source: 'server',
        route: req.originalUrl || req.path || '/',
        message: msg,
        stack,
        userId: req.authUser?.id ?? null,
        userAgent: ua,
      });
    } catch {
      // Never fail error handler if DB fails
    }

    if (!res.headersSent) {
      res.status(500).json({ error: 'Erro interno do servidor.' });
    }
  });
}
