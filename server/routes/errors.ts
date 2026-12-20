import express from 'express';
import type { RepositoryRegistry } from '../repositories/index.js';

export function createErrorsRouter(repos: RepositoryRegistry): express.Router {
  const router = express.Router();

  router.post('/', (req, res) => {
    const ip = req.ip || 'unknown';
    const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    if (!message) {
      res.status(400).json({ error: 'Mensagem de erro obrigatória.' });
      return;
    }

    const route = typeof req.body?.route === 'string' ? req.body.route : '/';
    const stack = typeof req.body?.stack === 'string' ? req.body.stack : null;
    const ua = typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : null;

    const recorded = repos.errorLogs.record({
      source: 'frontend',
      route,
      message,
      stack,
      userId: req.authUser?.id ?? null,
      userAgent: ua,
      rateKey: `fe:${ip}:${message.slice(0, 60)}`,
    });

    res.status(recorded ? 201 : 202).json({ ok: true, recorded });
  });

  return router;
}
