import fs from 'node:fs';
import path from 'node:path';
import { loadEnv, PROJECT_ROOT } from '../config/env.js';
import { closeDb, getDb } from '../db/client.js';
import { createRepositories } from '../repositories/index.js';
import {
  normalizeRawQuestion,
  type NormalizedQuestionRecord,
  type RawImportQuestion,
} from '../utils/questionMapper.js';

const BATCH_SIZE = 500;

function main(): void {
  loadEnv();

  const customArg = process.argv[2];
  const filePath = customArg
    ? path.resolve(process.cwd(), customArg)
    : path.join(PROJECT_ROOT, 'data', 'banco_revalida_limpo.json');

  if (!fs.existsSync(filePath)) {
    console.error(`Erro: arquivo não encontrado em ${filePath}`);
    process.exit(1);
  }

  const rawText = fs.readFileSync(filePath, 'utf8');
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch (err) {
    console.error('Erro: JSON inválido.', err instanceof Error ? err.message : err);
    process.exit(1);
  }

  if (!Array.isArray(parsed)) {
    console.error('Erro: o JSON deve conter um array de questões na raiz.');
    process.exit(1);
  }

  const db = getDb();
  try {
    const repos = createRepositories(db);
    const validExamSlugs = new Set(repos.questions.listExams(false).map((e) => e.slug));

    const normalized: NormalizedQuestionRecord[] = [];
    let errors = 0;
    let warningsCount = 0;

    for (let i = 0; i < parsed.length; i++) {
      const res = normalizeRawQuestion(parsed[i] as RawImportQuestion, i + 1, validExamSlugs);
      if (!res.ok) {
        errors += 1;
        if (errors <= 10) {
          console.warn(`Linha ${i + 1} ignorada: ${res.error}`);
        }
        continue;
      }
      if (res.warnings.length > 0) warningsCount += 1;
      normalized.push(res.value);
    }

    let totalInserted = 0;
    let totalUpdated = 0;

    for (let i = 0; i < normalized.length; i += BATCH_SIZE) {
      const batch = normalized.slice(i, i + BATCH_SIZE);
      const { inserted, updated } = repos.questions.upsertBatch(batch, 'upsert');
      totalInserted += inserted;
      totalUpdated += updated;
      const batchNum = Math.floor(i / BATCH_SIZE) + 1;
      const totalBatches = Math.ceil(normalized.length / BATCH_SIZE);
      console.log(
        `Lote ${batchNum}/${totalBatches}: +${inserted} inseridas, ${updated} atualizadas (${Math.min(
          i + BATCH_SIZE,
          normalized.length
        )}/${normalized.length})`
      );
    }

    const totalInDb = repos.questions.countAll();
    repos.auditLogs.record({
      actorId: null,
      actorEmail: 'cli:import',
      action: 'questions.cli_import',
      targetType: 'question_bank',
      details: {
        file: path.basename(filePath),
        sourceCount: parsed.length,
        inserted: totalInserted,
        updated: totalUpdated,
        errors,
        warnings: warningsCount,
        totalInDb,
      },
    });

    console.log(
      `Importação concluída: ${totalInserted} inseridas, ${totalUpdated} atualizadas, ${errors} erros, ${warningsCount} com avisos (ex.: dificuldade/explicação parcial). Total no banco: ${totalInDb}.`
    );
  } finally {
    closeDb();
  }
}

main();
