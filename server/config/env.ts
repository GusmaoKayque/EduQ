import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';

export const PROJECT_ROOT = path.resolve(import.meta.dirname, '..', '..');

let loaded = false;

export function loadEnv(): void {
  if (loaded) return;
  loaded = true;

  const envLocalPath = path.join(PROJECT_ROOT, '.env.local');
  const envPath = path.join(PROJECT_ROOT, '.env');

  if (fs.existsSync(envLocalPath)) {
    dotenv.config({ path: envLocalPath, override: false });
  }
  if (fs.existsSync(envPath)) {
    dotenv.config({ path: envPath, override: false });
  }
}

export function getDbPath(): string {
  loadEnv();
  const configured = process.env.DB_PATH?.trim() || 'data/eduq.db';
  return path.isAbsolute(configured)
    ? configured
    : path.resolve(PROJECT_ROOT, configured);
}
