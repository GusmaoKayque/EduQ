import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { getDbPath } from '../config/env.js';
import { runMigrations } from './migrations.js';

let cachedDb: Database.Database | null = null;

export function getDb(customPath?: string): Database.Database {
  if (cachedDb && !customPath) return cachedDb;

  const dbPath = customPath || getDbPath();
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });

  const db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  runMigrations(db);

  if (!customPath) {
    cachedDb = db;
  }
  return db;
}

export function closeDb(): void {
  if (cachedDb) {
    cachedDb.close();
    cachedDb = null;
  }
}
