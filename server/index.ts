import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import express from 'express';
import { attachServerErrorHandler, createApp } from './app.js';
import { loadEnv, PROJECT_ROOT } from './config/env.js';
import { getDb } from './db/client.js';
import { createRepositories } from './repositories/index.js';

export async function startServer(): Promise<void> {
  loadEnv();

  const db = getDb();
  const repos = createRepositories(db);
  repos.sessions.purgeExpired();

  const app = createApp(repos);
  const httpServer = http.createServer(app);

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      root: PROJECT_ROOT,
      appType: 'spa',
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
      },
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(PROJECT_ROOT, 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build não encontrado. Execute npm run build.');
      }
    });
  }

  attachServerErrorHandler(app, repos);

  const port = Number(process.env.PORT) || 3000;
  const host = process.env.HOST || '0.0.0.0';

  httpServer.listen(port, host, () => {
    console.log(`EduQ server running on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Erro ao iniciar servidor EduQ:', err);
  process.exit(1);
});
