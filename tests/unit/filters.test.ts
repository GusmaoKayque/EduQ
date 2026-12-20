import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { getDb } from '../../server/db/client.js';
import { SqliteQuestionRepository } from '../../server/repositories/sqlite/questionRepository.js';
import type { NormalizedQuestionRecord } from '../../server/utils/questionMapper.js';

const tempFiles: string[] = [];

function createTempRepo() {
  const dbPath = path.join(os.tmpdir(), `eduq-filter-unit-${Date.now()}-${Math.random().toString(36).slice(2)}.db`);
  tempFiles.push(dbPath, `${dbPath}-wal`, `${dbPath}-shm`);
  const db = getDb(dbPath);
  const repo = new SqliteQuestionRepository(db);
  return { db, repo };
}

function makeQ(partial: Partial<NormalizedQuestionRecord> & { id: string }): NormalizedQuestionRecord {
  return {
    code: 'Q.1',
    specialtyId: 'cardiologia',
    specialtyName: 'Cardiologia',
    subspecialtyId: null,
    subjectId: null,
    topic: 'Cardiologia',
    difficulty: 'Fácil',
    board: 'FGV',
    year: 2024,
    stem: 'Enunciado clínico de teste para filtro.',
    imageUrl: null,
    imageAlt: null,
    imageCaption: null,
    options: [
      { id: 'a', letter: 'A', text: 'A' },
      { id: 'b', letter: 'B', text: 'B' },
      { id: 'c', letter: 'C', text: 'C' },
      { id: 'd', letter: 'D', text: 'D' },
    ],
    correctOptionId: 'a',
    explanation: 'Explicação',
    alternativeExplanations: {},
    status: 'active',
    origin: 'manual',
    exams: [],
    metadata: {},
    createdAt: Date.now(),
    updatedAt: Date.now(),
    ...partial,
  };
}

afterEach(() => {
  while (tempFiles.length) {
    const f = tempFiles.pop()!;
    if (fs.existsSync(f)) fs.unlinkSync(f);
  }
});

describe('Filtros OU dentro do grupo, E entre grupos + Geral', () => {
  it('aplica OU dentro do mesmo grupo (especialidades, provas) e E entre grupos', () => {
    const { db, repo } = createTempRepo();
    try {
      repo.upsertBatch([
        makeQ({ id: 'q1', specialtyId: 'cardiologia', specialtyName: 'Cardiologia', difficulty: 'Fácil', exams: ['revalida'] }),
        makeQ({ id: 'q2', specialtyId: 'pediatria', specialtyName: 'Pediatria', difficulty: 'Média', exams: ['enamed'] }),
        makeQ({ id: 'q3', specialtyId: 'pediatria', specialtyName: 'Pediatria', difficulty: 'Fácil', exams: ['revalida'] }),
        makeQ({ id: 'q4', specialtyId: 'cardiologia', specialtyName: 'Cardiologia', difficulty: 'Fácil', exams: [] }),
      ]);

      // OU em especialidades (Cardiologia OU Pediatria) AND dificuldade Fácil AND prova Revalida (sem Geral)
      const res1 = repo.list({
        status: 'active',
        specialties: ['Cardiologia', 'Pediatria'],
        difficulties: ['Fácil'],
        exams: ['revalida'],
        includeGeneral: false,
      });
      expect(res1.items.map((i) => i.id).sort()).toEqual(['q1', 'q3']);

      // Mesmo filtro incluindo Geral (q4 entra)
      const res2 = repo.list({
        status: 'active',
        specialties: ['Cardiologia', 'Pediatria'],
        difficulties: ['Fácil'],
        exams: ['revalida'],
        includeGeneral: true,
      });
      expect(res2.items.map((i) => i.id).sort()).toEqual(['q1', 'q3', 'q4']);

      // OU em provas (revalida OU enamed) AND dificuldade Média
      const res3 = repo.list({
        status: 'active',
        exams: ['revalida', 'enamed'],
        difficulties: ['Média'],
      });
      expect(res3.items.map((i) => i.id)).toEqual(['q2']);
    } finally {
      db.close();
    }
  });
});
