import { execFileSync, spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { getDb } from '../../server/db/client.js';
import { PROJECT_ROOT } from '../../server/config/env.js';
import { createRepositories } from '../../server/repositories/index.js';

const tempFiles: string[] = [];

function createTempPath(prefix: string, ext = '.db'): string {
  const p = path.join(os.tmpdir(), `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2)}${ext}`);
  tempFiles.push(p);
  if (ext === '.db') tempFiles.push(`${p}-wal`, `${p}-shm`);
  return p;
}

afterEach(() => {
  while (tempFiles.length) {
    const f = tempFiles.pop()!;
    if (fs.existsSync(f)) fs.unlinkSync(f);
  }
});

describe('Seed idempotente e Importação idempotente', () => {
  it('seed falha com mensagem clara quando ADMIN_SEED_PASSWORD está ausente e roda 2x sem duplicar quando definida', () => {
    const dbPath = createTempPath('eduq-seed-test');
    const tsxBin = path.join(PROJECT_ROOT, 'node_modules', '.bin', 'tsx');
    const seedScript = path.join(PROJECT_ROOT, 'server', 'scripts', 'seedAdmin.ts');

    // Sem ADMIN_SEED_PASSWORD (override vazio para garantir mesmo se houver .env.local)
    const failRun = spawnSync(tsxBin, [seedScript], {
      cwd: PROJECT_ROOT,
      env: { ...process.env, DB_PATH: dbPath, ADMIN_SEED_PASSWORD: '' },
      encoding: 'utf8',
    });
    expect(failRun.status).not.toBe(0);
    expect(failRun.stderr).toContain('ADMIN_SEED_PASSWORD');

    // Com ADMIN_SEED_PASSWORD em memória -> 2x sem duplicar
    const tempPass = `Seed_${crypto.randomBytes(6).toString('hex')}`;
    const envWithPass = { ...process.env, DB_PATH: dbPath, ADMIN_SEED_PASSWORD: tempPass };
    const out1 = execFileSync(tsxBin, [seedScript], { cwd: PROJECT_ROOT, env: envWithPass, encoding: 'utf8' });
    const out2 = execFileSync(tsxBin, [seedScript], { cwd: PROJECT_ROOT, env: envWithPass, encoding: 'utf8' });

    expect(out1).toContain('criado');
    expect(out2).toContain('atualizado');
    expect(out1).not.toContain(tempPass);
    expect(out2).not.toContain(tempPass);

    const db = getDb(dbPath);
    try {
      const repos = createRepositories(db);
      const list = repos.users.listUsers();
      expect(list.total).toBe(1);
      expect(list.users[0].email).toBe('kayquegusmao@gmail.com');
      expect(list.users[0].role).toBe('admin');
      expect(list.users[0].mustChangePassword).toBe(true);
    } finally {
      db.close();
    }
  });

  it('importação via script roda 2x sem duplicar (upsert por id)', () => {
    const dbPath = createTempPath('eduq-import-test');
    const jsonPath = createTempPath('eduq-import-sample', '.json');

    const samplePayload = [
      {
        id: 'imp-q-1',
        specialty_id: 'cardiologia',
        difficulty: 'facil',
        enunciado: 'Questão importada 1 com quatro opções.',
        options: [
          { id: 'a', text: 'Opção A' },
          { id: 'b', text: 'Opção B' },
          { id: 'c', text: 'Opção C' },
          { id: 'd', text: 'Opção D' },
        ],
        correct_option_id: 'a',
        explanation: 'Explicação 1',
        exams: ['revalida', 'desconhecida'],
      },
      {
        id: 'imp-q-2',
        specialty_id: 'pediatria',
        difficulty: null,
        enunciado: 'Questão importada 2 sem prova e dificuldade nula.',
        options: [
          { id: 'a', text: 'A1' },
          { id: 'b', text: 'B1' },
          { id: 'c', text: 'C1' },
          { id: 'd', text: 'D1' },
          { id: 'e', text: 'E1' },
        ],
        correct_option_id: 'e',
        explanation: 'Explicação 2',
      },
    ];
    fs.writeFileSync(jsonPath, JSON.stringify(samplePayload), 'utf8');

    const tsxBin = path.join(PROJECT_ROOT, 'node_modules', '.bin', 'tsx');
    const importScript = path.join(PROJECT_ROOT, 'server', 'scripts', 'importQuestions.ts');
    const env = { ...process.env, DB_PATH: dbPath };

    const out1 = execFileSync(tsxBin, [importScript, jsonPath], { cwd: PROJECT_ROOT, env, encoding: 'utf8' });
    const out2 = execFileSync(tsxBin, [importScript, jsonPath], { cwd: PROJECT_ROOT, env, encoding: 'utf8' });

    expect(out1).toContain('2 inseridas, 0 atualizadas');
    expect(out2).toContain('0 inseridas, 2 atualizadas');

    const db = getDb(dbPath);
    try {
      const repos = createRepositories(db);
      expect(repos.questions.countAll()).toBe(2);
      const q1 = repos.questions.findById('imp-q-1');
      expect(q1?.exams).toEqual(['revalida']);
    } finally {
      db.close();
    }
  });
});
