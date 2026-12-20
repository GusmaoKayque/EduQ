import { loadEnv } from '../config/env.js';
import { closeDb, getDb } from '../db/client.js';
import { createRepositories } from '../repositories/index.js';
import { hashPassword } from '../auth/password.js';

const ADMIN_EMAIL = 'kayquegusmao@gmail.com';
const ADMIN_NAME = 'Kayque (Admin)';

function main(): void {
  loadEnv();

  const rawPassword = process.env.ADMIN_SEED_PASSWORD;
  if (!rawPassword || !rawPassword.trim()) {
    console.error(
      'Erro: variável de ambiente ADMIN_SEED_PASSWORD não definida ou vazia em .env.local. Defina uma senha antes de executar o seed.'
    );
    process.exit(1);
  }

  if (rawPassword.length < 8) {
    console.error(
      'Erro: ADMIN_SEED_PASSWORD deve ter no mínimo 8 caracteres.'
    );
    process.exit(1);
  }

  const db = getDb();
  try {
    const repos = createRepositories(db);
    const passwordHash = hashPassword(rawPassword);
    const { user, created } = repos.users.upsertAdminSeed({
      email: ADMIN_EMAIL,
      name: ADMIN_NAME,
      role: 'admin',
      passwordHash,
      mustChangePassword: true,
    });

    repos.auditLogs.record({
      actorId: user.id,
      actorEmail: user.email,
      action: created ? 'seed.admin_created' : 'seed.admin_updated',
      targetType: 'user',
      targetId: user.id,
    });

    console.log(
      `Seed concluído (${created ? 'criado' : 'atualizado'}): ${user.email} | nome="${user.name}" | role=${user.role} | mustChangePassword=${user.mustChangePassword}`
    );
  } finally {
    closeDb();
  }
}

main();
