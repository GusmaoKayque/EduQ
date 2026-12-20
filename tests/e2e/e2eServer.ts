import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import express from 'express';
import { attachServerErrorHandler, createApp } from '../../server/app.js';
import { hashPassword } from '../../server/auth/password.js';
import { getLegalConfig } from '../../server/config/legal.js';
import { PROJECT_ROOT } from '../../server/config/env.js';
import { getDb } from '../../server/db/client.js';
import { createRepositories } from '../../server/repositories/index.js';

export interface E2eServerHandle {
  baseUrl: string;
  adminPass: string;
  stop: () => Promise<void>;
}

export async function startE2eServer(adminPass: string): Promise<E2eServerHandle> {
  const realDbPath = path.join(PROJECT_ROOT, 'data', 'eduq.db');
  const tempDbPath = path.join(
    os.tmpdir(),
    `eduq-pw-e2e-${process.pid}-${Date.now()}.db`
  );

  const sourceDb = new Database(realDbPath, { readonly: true });
  await sourceDb.backup(tempDbPath);
  sourceDb.close();

  const db = getDb(tempDbPath);
  db.exec('DELETE FROM sessions; DELETE FROM users; DELETE FROM error_log; DELETE FROM audit_logs;');

  const repos = createRepositories(db);
  const { user: seededAdmin } = repos.users.upsertAdminSeed({
    email: 'kayquegusmao@gmail.com',
    name: 'Kayque (Admin)',
    role: 'admin',
    passwordHash: hashPassword(adminPass),
    mustChangePassword: false,
  });
  repos.consents.record({
    userId: seededAdmin.id,
    tipo: 'termos_privacidade',
    versao: getLegalConfig().version,
    aceito: true,
    ipHash: 'e2e-seed-hash',
    userAgent: 'playwright-e2e',
  });

  const app = createApp(repos);
  const httpServer = http.createServer(app);

  const distDir = path.join(PROJECT_ROOT, 'dist');
  if (fs.existsSync(path.join(distDir, 'index.html'))) {
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      root: PROJECT_ROOT,
      appType: 'spa',
      server: { middlewareMode: true, hmr: false },
    });
    app.use(vite.middlewares);
  }

  attachServerErrorHandler(app, repos);

  await new Promise<void>((resolve) => {
    httpServer.listen(0, '127.0.0.1', () => resolve());
  });
  const addr = httpServer.address() as { port: number };
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  return {
    baseUrl,
    adminPass,
    stop: async () => {
      await new Promise<void>((resolve) => {
        httpServer.close(() => resolve());
      });
      try {
        db.close();
      } catch {
        // ignore
      }
      for (const f of [tempDbPath, `${tempDbPath}-wal`, `${tempDbPath}-shm`]) {
        if (fs.existsSync(f)) fs.unlinkSync(f);
      }
    },
  };
}
