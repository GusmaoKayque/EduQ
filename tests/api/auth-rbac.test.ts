import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { Server } from 'node:http';
import { afterEach, describe, expect, it } from 'vitest';
import { attachServerErrorHandler, createApp } from '../../server/app.js';
import { hashPassword } from '../../server/auth/password.js';
import { getDb } from '../../server/db/client.js';
import { createRepositories } from '../../server/repositories/index.js';

const tempFiles: string[] = [];
const activeCleanups: Array<() => Promise<void>> = [];

async function startTempServer() {
  const dbPath = path.join(os.tmpdir(), `eduq-api-test-${Date.now()}-${Math.random().toString(36).slice(2)}.db`);
  tempFiles.push(dbPath, `${dbPath}-wal`, `${dbPath}-shm`);

  const db = getDb(dbPath);
  const repos = createRepositories(db);
  const app = createApp(repos);

  // Route to trigger unhandled error in test
  app.get('/api/test-boom', () => {
    throw new Error('Falha simulada com password=segredo123');
  });

  attachServerErrorHandler(app, repos);

  const server: Server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const addr = server.address() as { port: number };
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  activeCleanups.push(
    () =>
      new Promise<void>((resolve) => {
        server.close(() => {
          db.close();
          resolve();
        });
      })
  );

  return { baseUrl, db, repos };
}

afterEach(async () => {
  while (activeCleanups.length) {
    const fn = activeCleanups.pop()!;
    await fn();
  }
  while (tempFiles.length) {
    const f = tempFiles.pop()!;
    if (fs.existsSync(f)) fs.unlinkSync(f);
  }
});

describe('API Auth, RBAC, Cookies, Persistência e Error Log (SQLite temporário)', () => {
  it('cadastro cria sempre role aluno, seta cookie HttpOnly + SameSite=Lax e bloqueia /api/admin/*', async () => {
    const { baseUrl } = await startTempServer();

    // Sem sessão -> 401 JSON em /api/admin/* e 302 redirect em /admin HTML
    const unauthApi = await fetch(`${baseUrl}/api/admin/dashboard`);
    expect(unauthApi.status).toBe(401);

    const unauthHtml = await fetch(`${baseUrl}/admin`, {
      headers: { Accept: 'text/html' },
      redirect: 'manual',
    });
    expect(unauthHtml.status).toBe(302);
    expect(unauthHtml.headers.get('location')).toBe('/?next=%2Fadmin');

    // Tentativa de cadastrar enviando role: 'admin' deve ignorar e gravar 'aluno'
    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Aluno Comum',
        email: 'aluno.comum@teste.local',
        password: 'TestUserPass!123',
        role: 'admin',
        targetExam: 'enamed',
        examDate: '2027-05-01',
        acceptTerms: true,
      }),
    });

    expect(regRes.status).toBe(201);
    const regData = await regRes.json();
    expect(regData.user.role).toBe('aluno');

    const setCookie = regRes.headers.get('set-cookie') || '';
    expect(setCookie.toLowerCase()).toContain('httponly');
    expect(setCookie.toLowerCase()).toContain('samesite=lax');
    const cookie = setCookie.split(';')[0];

    // Aluno bloqueado em /api/admin/* (403) e /admin (403)
    const studentAdminApi = await fetch(`${baseUrl}/api/admin/dashboard`, {
      headers: { Cookie: cookie },
    });
    expect(studentAdminApi.status).toBe(403);

    const studentHealthApi = await fetch(`${baseUrl}/api/admin/system-health`, {
      headers: { Cookie: cookie },
    });
    expect(studentHealthApi.status).toBe(403);

    const studentAdminHtml = await fetch(`${baseUrl}/admin`, {
      headers: { Accept: 'text/html', Cookie: cookie },
    });
    expect(studentAdminHtml.status).toBe(403);
  });

  it('mustChangePassword = true bloqueia todas as rotas protegidas exceto change-password, logout e me', async () => {
    const { baseUrl, repos } = await startTempServer();

    const tempAdminPass = `Adm_${crypto.randomBytes(6).toString('hex')}`;
    repos.users.upsertAdminSeed({
      email: 'kayquegusmao@gmail.com',
      name: 'Kayque (Admin)',
      role: 'admin',
      passwordHash: hashPassword(tempAdminPass),
      mustChangePassword: true,
    });

    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'kayquegusmao@gmail.com', password: tempAdminPass }),
    });
    expect(loginRes.status).toBe(200);
    const cookie = (loginRes.headers.get('set-cookie') || '').split(';')[0];

    // Bloqueado em /api/admin/* e /api/questions/* enquanto mustChangePassword = true
    const adminBlocked = await fetch(`${baseUrl}/api/admin/dashboard`, {
      headers: { Cookie: cookie },
    });
    expect(adminBlocked.status).toBe(403);
    const adminBlockedJson = await adminBlocked.json();
    expect(adminBlockedJson.code).toBe('PASSWORD_CHANGE_REQUIRED');

    const questionsBlocked = await fetch(`${baseUrl}/api/questions/summary`, {
      headers: { Cookie: cookie },
    });
    expect(questionsBlocked.status).toBe(403);

    const prefsBlocked = await fetch(`${baseUrl}/api/me/preferences`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ dailyGoal: 30 }),
    });
    expect(prefsBlocked.status).toBe(403);

    // /api/auth/me ainda funciona
    const meOk = await fetch(`${baseUrl}/api/auth/me`, { headers: { Cookie: cookie } });
    expect(meOk.status).toBe(200);

    // Troca de senha libera gate de senha, mas ainda exige aceite dos termos LGPD para admin do seed
    const newPass = `NewAdm_${crypto.randomBytes(6).toString('hex')}`;
    const cpRes = await fetch(`${baseUrl}/api/auth/change-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ currentPassword: tempAdminPass, newPassword: newPass }),
    });
    expect(cpRes.status).toBe(200);

    const termsBlocked = await fetch(`${baseUrl}/api/admin/dashboard`, {
      headers: { Cookie: cookie },
    });
    expect(termsBlocked.status).toBe(403);
    const termsBlockedJson = await termsBlocked.json();
    expect(termsBlockedJson.code).toBe('TERMS_ACCEPTANCE_REQUIRED');

    const consentRes = await fetch(`${baseUrl}/api/auth/consent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ acceptTerms: true, acceptMarketing: false }),
    });
    expect(consentRes.status).toBe(200);

    const adminOk = await fetch(`${baseUrl}/api/admin/dashboard`, {
      headers: { Cookie: cookie },
    });
    expect(adminOk.status).toBe(200);
  });

  it('rate limiter do login bloqueia após 8 tentativas inválidas', async () => {
    const { baseUrl } = await startTempServer();

    for (let i = 0; i < 8; i++) {
      const res = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'alvo@teste.local', password: 'errada' }),
      });
      expect(res.status).toBe(401);
    }

    const blockedRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'alvo@teste.local', password: 'errada' }),
    });
    expect(blockedRes.status).toBe(429);
  });

  it('persiste respostas, favoritas, anotações, caderno de erros e metas no servidor e avisa quando simulado tem menos questões que o pedido', async () => {
    const { baseUrl, repos } = await startTempServer();

    // Inserir 2 questões
    repos.questions.upsertBatch([
      {
        id: 'q-persist-1',
        code: 'Q.1',
        specialtyId: 'cardiologia',
        specialtyName: 'Cardiologia',
        subspecialtyId: null,
        subjectId: null,
        topic: 'IC',
        difficulty: 'Fácil',
        board: 'FGV',
        year: 2024,
        stem: 'Questão persistência 1',
        imageUrl: null,
        imageAlt: null,
        imageCaption: null,
        options: [
          { id: 'a', letter: 'A', text: 'Opt A' },
          { id: 'b', letter: 'B', text: 'Opt B' },
          { id: 'c', letter: 'C', text: 'Opt C' },
          { id: 'd', letter: 'D', text: 'Opt D' },
        ],
        correctOptionId: 'a',
        explanation: 'Exp 1',
        alternativeExplanations: {},
        status: 'active',
        origin: 'manual',
        exams: ['revalida'],
        metadata: {},
        createdAt: Date.now(),
        updatedAt: Date.now(),
      },
    ]);

    const reg = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Aluno Persistência',
        email: 'persist@teste.local',
        password: 'PersistPass!123',
        acceptTerms: true,
      }),
    });
    const cookie = (reg.headers.get('set-cookie') || '').split(';')[0];

    await fetch(`${baseUrl}/api/me/preferences`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ targetExam: 'revalida', examDate: '2027-08-15', dailyGoal: 40 }),
    });

    await fetch(`${baseUrl}/api/me/answers`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        questionId: 'q-persist-1',
        selectedLetter: 'B',
        isCorrect: false,
        timeSpentSeconds: 32,
      }),
    });

    await fetch(`${baseUrl}/api/me/favorites/q-persist-1`, {
      method: 'POST',
      headers: { Cookie: cookie },
    });

    await fetch(`${baseUrl}/api/me/notes`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        questionId: 'q-persist-1',
        title: 'Cardiologia • Q.1',
        content: 'Revisar doses do estudo DOSE.',
      }),
    });

    const meRes = await fetch(`${baseUrl}/api/auth/me`, { headers: { Cookie: cookie } });
    const me = await meRes.json();
    expect(me.user.targetExam).toBe('revalida');
    expect(me.user.examDate).toBe('2027-08-15');
    expect(me.user.dailyGoal).toBe(40);
    expect(me.state.answers['q-persist-1'].selectedLetter).toBe('B');
    expect(me.state.errorIds).toContain('q-persist-1');
    expect(me.state.favorites).toContain('q-persist-1');
    expect(me.state.notes[0].content).toBe('Revisar doses do estudo DOSE.');

    // Simulado pedindo 20 quando só há 1 retorna availableCount = 1
    const poolRes = await fetch(`${baseUrl}/api/questions/exam-pool`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ type: 'misto', count: 20, dryRun: true }),
    });
    const poolJson = await poolRes.json();
    expect(poolJson.availableCount).toBe(1);
  });

  it('captura erros do servidor e frontend sem vazar segredos e restringe Saúde do sistema apenas ao role admin', async () => {
    const { baseUrl, repos } = await startTempServer();

    const boomRes = await fetch(`${baseUrl}/api/test-boom`);
    expect(boomRes.status).toBe(500);

    await fetch(`${baseUrl}/api/errors`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ route: '/questoes', message: 'Erro React de teste' }),
    });

    // Editor não pode abrir /api/admin/system-health (apenas admin)
    const editorPass = `Edt_${crypto.randomBytes(6).toString('hex')}`;
    repos.users.create({
      id: 'usr-editor-test',
      email: 'editor@teste.local',
      name: 'Editor Teste',
      role: 'editor',
      passwordHash: hashPassword(editorPass),
    });
    repos.consents.record({
      userId: 'usr-editor-test',
      tipo: 'termos_privacidade',
      versao: '2026-12-v1',
      aceito: true,
      ipHash: 'test-hash',
      userAgent: 'vitest',
    });
    const edLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'editor@teste.local', password: editorPass }),
    });
    const edCookie = (edLogin.headers.get('set-cookie') || '').split(';')[0];

    const edHealth = await fetch(`${baseUrl}/api/admin/system-health`, {
      headers: { Cookie: edCookie },
    });
    expect(edHealth.status).toBe(403);

    // Admin acessa Saúde do sistema e vê erros sanitizados
    const admPass = `Adm_${crypto.randomBytes(6).toString('hex')}`;
    const { user: seededAdm } = repos.users.upsertAdminSeed({
      email: 'kayquegusmao@gmail.com',
      name: 'Kayque (Admin)',
      role: 'admin',
      passwordHash: hashPassword(admPass),
      mustChangePassword: false,
    });
    repos.consents.record({
      userId: seededAdm.id,
      tipo: 'termos_privacidade',
      versao: '2026-12-v1',
      aceito: true,
      ipHash: 'test-hash',
      userAgent: 'vitest',
    });
    const admLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'kayquegusmao@gmail.com', password: admPass }),
    });
    const admCookie = (admLogin.headers.get('set-cookie') || '').split(';')[0];

    const healthRes = await fetch(`${baseUrl}/api/admin/system-health`, {
      headers: { Cookie: admCookie },
    });
    expect(healthRes.status).toBe(200);
    const health = await healthRes.json();
    expect(health.errors.length).toBeGreaterThanOrEqual(2);
    const serverErr = health.errors.find((e: { source: string }) => e.source === 'server');
    expect(serverErr.message).not.toContain('segredo123');
    expect(serverErr.message).toContain('[REDACTED]');
  });

  it('LGPD e Logout: recusa cadastro sem aceite (400), grava consent_log append-only, invalida sessão no logout (401), bloqueia usuário sem aceite da versão vigente, exporta e exclui dados', async () => {
    const { baseUrl, db, repos } = await startTempServer();

    // 1. Cadastro sem aceite é recusado (400)
    const noConsentRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Sem Aceite',
        email: 'sem.aceite@teste.local',
        password: 'ValidPass!123',
      }),
    });
    expect(noConsentRes.status).toBe(400);

    // 2. Cadastro com aceite grava consent_log (termos_privacidade + comunicados)
    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'EduQ-Test-Agent/1.0',
      },
      body: JSON.stringify({
        name: 'Aluno LGPD',
        email: 'lgpd@teste.local',
        password: 'LgpdPass!123',
        acceptTerms: true,
        acceptMarketing: true,
      }),
    });
    expect(regRes.status).toBe(201);
    const regJson = await regRes.json();
    const userId = regJson.user.id as string;
    let cookie = (regRes.headers.get('set-cookie') || '').split(';')[0];

    const initialLogs = repos.consents.listByUser(userId);
    expect(initialLogs).toHaveLength(2);
    expect(initialLogs.some((c) => c.tipo === 'termos_privacidade' && c.aceito && c.versao === '2026-12-v1')).toBe(true);
    expect(initialLogs.some((c) => c.tipo === 'comunicados' && c.aceito && c.userAgent === 'EduQ-Test-Agent/1.0')).toBe(true);
    expect(repos.consents.isMarketingConsented(userId)).toBe(true);

    // 3. Revogar comunicados gera nova linha (nunca sobrescreve)
    const revokeRes = await fetch(`${baseUrl}/api/me/privacy/marketing`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ acceptMarketing: false }),
    });
    expect(revokeRes.status).toBe(200);
    const logsAfterRevoke = repos.consents.listByUser(userId);
    expect(logsAfterRevoke).toHaveLength(3);
    expect(logsAfterRevoke[0].tipo).toBe('comunicados');
    expect(logsAfterRevoke[0].aceito).toBe(false);
    expect(repos.consents.isMarketingConsented(userId)).toBe(false);
    expect(repos.consents.listMarketingConsentedUserIds()).not.toContain(userId);

    // 4. Logout invalida sessão no servidor e apaga cookie (401 depois)
    const logoutRes = await fetch(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: { Cookie: cookie },
    });
    expect(logoutRes.status).toBe(200);
    const clearedCookieHeader = logoutRes.headers.get('set-cookie') || '';
    expect(clearedCookieHeader).toContain('eduq_session=;');

    const afterLogoutMeState = await fetch(`${baseUrl}/api/me/state`, {
      headers: { Cookie: cookie },
    });
    expect(afterLogoutMeState.status).toBe(401);

    // 5. Usuário sem aceite da versão atual é bloqueado nas rotas, exceto aceite e logout
    const reloginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'lgpd@teste.local', password: 'LgpdPass!123' }),
    });
    expect(reloginRes.status).toBe(200);
    cookie = (reloginRes.headers.get('set-cookie') || '').split(';')[0];

    const previousVersion = process.env.LEGAL_DOCUMENTS_VERSION;
    process.env.LEGAL_DOCUMENTS_VERSION = '2027-01-v2';
    try {
      const blockedSummary = await fetch(`${baseUrl}/api/questions/summary`, {
        headers: { Cookie: cookie },
      });
      expect(blockedSummary.status).toBe(403);
      const blockedJson = await blockedSummary.json();
      expect(blockedJson.code).toBe('TERMS_ACCEPTANCE_REQUIRED');

      const meStillOk = await fetch(`${baseUrl}/api/auth/me`, {
        headers: { Cookie: cookie },
      });
      expect(meStillOk.status).toBe(200);
      const meJson = await meStillOk.json();
      expect(meJson.user.needsTermsAcceptance).toBe(true);

      const reacceptRes = await fetch(`${baseUrl}/api/auth/consent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({ acceptTerms: true }),
      });
      expect(reacceptRes.status).toBe(200);

      const unblockedSummary = await fetch(`${baseUrl}/api/questions/summary`, {
        headers: { Cookie: cookie },
      });
      expect(unblockedSummary.status).toBe(200);

      // 6. Exportação de dados e exclusão de conta remove dados pessoais e encerra sessão
      await fetch(`${baseUrl}/api/me/notes`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({ questionId: 'q-lgpd', title: 'Teste', content: 'Anotação pessoal' }),
      });

      const exportRes = await fetch(`${baseUrl}/api/me/privacy/export`, {
        headers: { Cookie: cookie },
      });
      expect(exportRes.status).toBe(200);
      const exportData = await exportRes.json();
      expect(exportData.profile.email).toBe('lgpd@teste.local');
      expect(exportData.notes).toHaveLength(1);
      expect(exportData.consents.length).toBeGreaterThanOrEqual(4);

      // Confirmação com e-mail errado falha (400)
      const badDeleteRes = await fetch(`${baseUrl}/api/me/account`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({ confirmEmail: 'outro@teste.local' }),
      });
      expect(badDeleteRes.status).toBe(400);

      // Exclusão confirmada apaga usuário, dados e sessão
      const deleteRes = await fetch(`${baseUrl}/api/me/account`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({ confirmEmail: 'lgpd@teste.local' }),
      });
      expect(deleteRes.status).toBe(200);

      expect(repos.users.findById(userId)).toBeNull();
      const notesLeft = db.prepare('SELECT COUNT(*) as c FROM user_notes WHERE user_id = ?').get(userId) as { c: number };
      const consentsLeft = db.prepare('SELECT COUNT(*) as c FROM consent_log WHERE user_id = ?').get(userId) as { c: number };
      expect(notesLeft.c).toBe(0);
      expect(consentsLeft.c).toBe(0);

      const postDeleteState = await fetch(`${baseUrl}/api/me/state`, {
        headers: { Cookie: cookie },
      });
      expect(postDeleteState.status).toBe(401);
    } finally {
      if (previousVersion === undefined) {
        delete process.env.LEGAL_DOCUMENTS_VERSION;
      } else {
        process.env.LEGAL_DOCUMENTS_VERSION = previousVersion;
      }
    }
  });
});
