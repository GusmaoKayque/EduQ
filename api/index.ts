import type { IncomingMessage, ServerResponse } from 'node:http';
import { attachServerErrorHandler, createApp } from '../server/app.js';
import { loadEnv } from '../server/config/env.js';
import { getDb } from '../server/db/client.js';
import { createRepositories } from '../server/repositories/index.js';

let cachedApp: ReturnType<typeof createApp> | null = null;

function getApp() {
  if (cachedApp) return cachedApp;
  loadEnv();
  const db = getDb(process.env.DB_PATH || '/tmp/eduq.db');
  const repos = createRepositories(db);
  repos.sessions.purgeExpired();
  const app = createApp(repos);
  attachServerErrorHandler(app, repos);
  cachedApp = app;
  return app;
}

export default function handler(req: IncomingMessage, res: ServerResponse) {
  const app = getApp();
  return app(req as Parameters<typeof app>[0], res as Parameters<typeof app>[1]);
}
