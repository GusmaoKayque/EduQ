import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { describe, expect, it } from 'vitest';
import expectedStats from './expectedBankStats.json' with { type: 'json' };
import { PROJECT_ROOT } from '../../server/config/env.js';

describe('Integridade do banco real importado (somente leitura)', () => {
  const dbPath = path.join(PROJECT_ROOT, 'data', 'eduq.db');

  it('bate com a distribuição esperada e não possui corrupção estrutural', () => {
    expect(fs.existsSync(dbPath)).toBe(true);
    const db = new Database(dbPath, { readonly: true });

    try {
      const totalActive = (
        db.prepare("SELECT COUNT(*) as c FROM questions WHERE status = 'active'").get() as { c: number }
      ).c;
      expect(totalActive).toBe(expectedStats.totalActive);

      const distinctSpecs = (
        db.prepare('SELECT COUNT(DISTINCT specialty_id) as c FROM questions').get() as { c: number }
      ).c;
      expect(distinctSpecs).toBe(expectedStats.specialtiesCount);

      const diffRows = db
        .prepare("SELECT COALESCE(difficulty, 'null') as d, COUNT(*) as c FROM questions GROUP BY COALESCE(difficulty, 'null')")
        .all() as Array<{ d: string; c: number }>;
      const diffMap = Object.fromEntries(diffRows.map((r) => [r.d, r.c]));
      expect(diffMap).toEqual(expectedStats.difficultyDistribution);

      const duplicateIds = (
        db.prepare('SELECT COUNT(*) as c FROM (SELECT id FROM questions GROUP BY id HAVING COUNT(*) > 1)').get() as {
          c: number;
        }
      ).c;
      expect(duplicateIds).toBe(0);

      const rows = db
        .prepare('SELECT id, stem, options_json, correct_option_id FROM questions')
        .all() as Array<{
        id: string;
        stem: string;
        options_json: string;
        correct_option_id: string;
      }>;

      let count4 = 0;
      let count5 = 0;
      let invalidCorrect = 0;
      let emptyStem = 0;
      let dupOptionText = 0;

      for (const r of rows) {
        if (!r.stem || !r.stem.trim()) emptyStem += 1;
        const opts = JSON.parse(r.options_json) as Array<{ id: string; text: string }>;
        if (opts.length === 4) count4 += 1;
        else if (opts.length === 5) count5 += 1;
        if (!opts.some((o) => o.id === r.correct_option_id)) invalidCorrect += 1;
        const texts = opts.map((o) => String(o.text || '').trim().toLowerCase());
        if (new Set(texts).size !== texts.length) dupOptionText += 1;
      }

      expect(count4).toBe(expectedStats.options4Count);
      expect(count5).toBe(expectedStats.options5Count);
      expect(invalidCorrect).toBe(0);
      expect(emptyStem).toBe(0);
      expect(dupOptionText).toBe(0);
    } finally {
      db.close();
    }
  });
});
