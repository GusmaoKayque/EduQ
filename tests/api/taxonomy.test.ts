import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { Server } from 'node:http';
import Database from 'better-sqlite3';
import { afterEach, describe, expect, it } from 'vitest';
import { attachServerErrorHandler, createApp } from '../../server/app.js';
import { hashPassword } from '../../server/auth/password.js';
import { PROJECT_ROOT } from '../../server/config/env.js';
import { getLegalConfig } from '../../server/config/legal.js';
import { getDb } from '../../server/db/client.js';
import { createRepositories } from '../../server/repositories/index.js';
import type { TaxonomyTreeNode } from '../../shared/taxonomy.js';

const cleanups: Array<() => Promise<void>> = [];

async function startTempServerWithRealCopy() {
  const realDbPath = path.join(PROJECT_ROOT, 'data', 'eduq.db');
  const tempDbPath = path.join(
    os.tmpdir(),
    `eduq-tax-test-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}.db`
  );

  const src = new Database(realDbPath, { readonly: true });
  await src.backup(tempDbPath);
  src.close();

  const db = getDb(tempDbPath);
  const repos = createRepositories(db);
  const app = createApp(repos);
  attachServerErrorHandler(app, repos);

  const server: Server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const addr = server.address() as { port: number };
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  cleanups.push(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    try {
      db.close();
    } catch {
      // ignore
    }
    for (const f of [tempDbPath, `${tempDbPath}-wal`, `${tempDbPath}-shm`]) {
      if (fs.existsSync(f)) fs.unlinkSync(f);
    }
  });

  return { baseUrl, db, repos };
}

afterEach(async () => {
  while (cleanups.length) {
    const fn = cleanups.pop()!;
    await fn();
  }
});

describe('Taxonomia em Árvore, Lacunas, Mesclagem e RBAC', () => {
  it('todas as 6.351 questões aparecem na árvore, soma dos filhos = pai e migração 2x não duplica nós', async () => {
    const { db, repos } = await startTempServerWithRealCopy();

    const beforeNodes = (db.prepare('SELECT COUNT(*) as c FROM taxonomy_nodes').get() as { c: number }).c;
    const secondRun = repos.taxonomy.syncFromQuestions();
    const afterNodes = (db.prepare('SELECT COUNT(*) as c FROM taxonomy_nodes').get() as { c: number }).c;
    expect(secondRun.createdNodes).toBe(0);
    expect(afterNodes).toBe(beforeNodes);

    const actualQuestionCount = (db.prepare('SELECT COUNT(*) as c FROM questions').get() as { c: number }).c;
    expect(actualQuestionCount).toBeGreaterThanOrEqual(6351);

    const { tree, totalQuestions } = repos.taxonomy.getTree({ status: 'all' });
    expect(totalQuestions).toBe(actualQuestionCount);

    const rootSum = tree.reduce((acc, n) => acc + n.total, 0);
    expect(rootSum).toBe(actualQuestionCount);

    const verifyParentEqChildren = (node: TaxonomyTreeNode) => {
      if (node.children.length > 0) {
        const childrenSum = node.children.reduce((acc, c) => acc + c.total, 0);
        expect(childrenSum + node.directCount).toBe(node.total);
        for (const c of node.children) verifyParentEqChildren(c);
      }
    };
    for (const root of tree) verifyParentEqChildren(root);

    // Log unmapped count for transparency
    const unmapped = repos.taxonomy.getUnmappedSpecialties();
    expect(Array.isArray(unmapped)).toBe(true);
  });

  it('mesclar nós atualiza questões em transação e preserva totais; aluno recebe 403 nos endpoints admin', async () => {
    const { baseUrl, repos } = await startTempServerWithRealCopy();

    const adminPass = `Adm_${crypto.randomBytes(6).toString('hex')}`;
    const { user: admin } = repos.users.upsertAdminSeed({
      email: 'admin.tax@teste.local',
      name: 'Admin Tax',
      role: 'admin',
      passwordHash: hashPassword(adminPass),
      mustChangePassword: false,
    });
    repos.consents.record({
      userId: admin.id,
      tipo: 'termos_privacidade',
      versao: getLegalConfig().version,
      aceito: true,
      ipHash: 'h',
      userAgent: 'vitest',
    });

    const studentPass = `Stu_${crypto.randomBytes(6).toString('hex')}`;
    const student = repos.users.create({
      id: `usr-stu-${crypto.randomUUID()}`,
      email: 'aluno.tax@teste.local',
      name: 'Aluno Tax',
      role: 'aluno',
      passwordHash: hashPassword(studentPass),
    });
    repos.consents.record({
      userId: student.id,
      tipo: 'termos_privacidade',
      versao: getLegalConfig().version,
      aceito: true,
      ipHash: 'h',
      userAgent: 'vitest',
    });

    const admLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin.tax@teste.local', password: adminPass }),
    });
    const admCookie = (admLogin.headers.get('set-cookie') || '').split(';')[0];

    const stuLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'aluno.tax@teste.local', password: studentPass }),
    });
    const stuCookie = (stuLogin.headers.get('set-cookie') || '').split(';')[0];

    // Aluno bloqueado (403) nos endpoints de gestão da taxonomia e lacunas
    for (const ep of [
      '/api/admin/taxonomy/gaps',
      '/api/admin/taxonomy/gaps/export?format=csv',
      '/api/admin/taxonomy/duplicates',
      '/api/admin/taxonomy/unmapped',
    ]) {
      const r = await fetch(`${baseUrl}${ep}`, { headers: { Cookie: stuCookie } });
      expect(r.status).toBe(403);
    }

    // Aluno vê /api/taxonomy/tree SEM adminStats
    const stuTreeRes = await fetch(`${baseUrl}/api/taxonomy/tree?includeAdminStats=true`, {
      headers: { Cookie: stuCookie },
    });
    expect(stuTreeRes.status).toBe(200);
    const stuTree = await stuTreeRes.json();
    expect(stuTree.tree[0].adminStats).toBeUndefined();

    // Admin vê /api/taxonomy/tree COM adminStats e exporta lacunas CSV/JSON
    const admTreeRes = await fetch(`${baseUrl}/api/taxonomy/tree`, {
      headers: { Cookie: admCookie },
    });
    expect(admTreeRes.status).toBe(200);
    const admTree = await admTreeRes.json();
    expect(admTree.tree[0].adminStats).toBeDefined();

    const csvRes = await fetch(`${baseUrl}/api/admin/taxonomy/gaps/export?format=csv`, {
      headers: { Cookie: admCookie },
    });
    expect(csvRes.status).toBe(200);
    const csvText = await csvRes.text();
    expect(csvText).toContain('caminho_completo');

    // Criar questão de IA -> deve entrar sempre como origin='ia' e status='review'
    const aiCreateRes = await fetch(`${baseUrl}/api/admin/questions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: admCookie },
      body: JSON.stringify({
        stem: 'Questão gerada por IA para teste de revisão obrigatória.',
        options: [
          { id: 'a', text: 'Alt A' },
          { id: 'b', text: 'Alt B' },
          { id: 'c', text: 'Alt C' },
          { id: 'd', text: 'Alt D' },
        ],
        correctOptionId: 'a',
        explanation: 'Explicação',
        specialtyId: 'cardiologia',
        status: 'active',
        origin: 'gerada por IA',
      }),
    });
    expect(aiCreateRes.status).toBe(201);
    const aiJson = await aiCreateRes.json();
    expect(aiJson.item.origin).toBe('ia');
    expect(aiJson.item.status).toBe('review');

    // Mesclar 2 nós de teste e verificar que totais são preservados
    const beforeTotal = repos.taxonomy.getTree({ status: 'all' }).totalQuestions;
    const nodeA = repos.taxonomy.createNode({
      parentId: 'area-clinica-medica',
      level: 'specialty',
      displayName: 'Espec Dup A',
      slug: 'espec-dup-a',
    });
    const nodeB = repos.taxonomy.createNode({
      parentId: 'area-clinica-medica',
      level: 'specialty',
      displayName: 'Espec Dup B',
      slug: 'espec-dup-b',
    });
    const previewRes = await fetch(
      `${baseUrl}/api/admin/taxonomy/nodes/${nodeA.id}/merge-preview?targetId=${nodeB.id}`,
      { headers: { Cookie: admCookie } }
    );
    expect(previewRes.status).toBe(200);
    const mergeRes = await fetch(`${baseUrl}/api/admin/taxonomy/nodes/merge`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: admCookie },
      body: JSON.stringify({ sourceId: nodeA.id, targetId: nodeB.id }),
    });
    expect(mergeRes.status).toBe(200);
    expect(repos.taxonomy.findNodeById(nodeA.id)?.mergedIntoId).toBe(nodeB.id);
    expect(repos.taxonomy.getTree({ status: 'all' }).totalQuestions).toBe(beforeTotal);
  });

  it('Resumo por especialidade: soma bate com total do banco, respeita filtros, aluno 403, metas apenas admin/editor e invalida cache após importação e ação em massa', async () => {
    const { baseUrl, db, repos } = await startTempServerWithRealCopy();
    const expectedTotal = (db.prepare('SELECT COUNT(*) as c FROM questions').get() as { c: number }).c;

    const adminPass = `Adm_${crypto.randomBytes(6).toString('hex')}`;
    const { user: admin } = repos.users.upsertAdminSeed({
      email: 'admin.summary@teste.local',
      name: 'Admin Summary',
      role: 'admin',
      passwordHash: hashPassword(adminPass),
      mustChangePassword: false,
    });
    repos.consents.record({
      userId: admin.id,
      tipo: 'termos_privacidade',
      versao: getLegalConfig().version,
      aceito: true,
      ipHash: 'h',
      userAgent: 'vitest',
    });

    const studentPass = `Stu_${crypto.randomBytes(6).toString('hex')}`;
    const student = repos.users.create({
      id: `usr-stu-sum-${crypto.randomUUID()}`,
      email: 'aluno.summary@teste.local',
      name: 'Aluno Summary',
      role: 'aluno',
      passwordHash: hashPassword(studentPass),
    });
    repos.consents.record({
      userId: student.id,
      tipo: 'termos_privacidade',
      versao: getLegalConfig().version,
      aceito: true,
      ipHash: 'h',
      userAgent: 'vitest',
    });

    const admLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin.summary@teste.local', password: adminPass }),
    });
    const admCookie = (admLogin.headers.get('set-cookie') || '').split(';')[0];

    const stuLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'aluno.summary@teste.local', password: studentPass }),
    });
    const stuCookie = (stuLogin.headers.get('set-cookie') || '').split(';')[0];

    // Visitante 401 e aluno 403
    expect((await fetch(`${baseUrl}/api/admin/questions/summary-by-specialty`)).status).toBe(401);
    expect(
      (await fetch(`${baseUrl}/api/admin/questions/summary-by-specialty`, { headers: { Cookie: stuCookie } })).status
    ).toBe(403);
    expect(
      (
        await fetch(`${baseUrl}/api/admin/questions/specialty-goals`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', Cookie: stuCookie },
          body: JSON.stringify({ defaultGoal: 50 }),
        })
      ).status
    ).toBe(403);

    // Soma das linhas igual ao total do banco
    const sumRes = await fetch(`${baseUrl}/api/admin/questions/summary-by-specialty`, {
      headers: { Cookie: admCookie },
    });
    expect(sumRes.status).toBe(200);
    const sumJson = await sumRes.json();
    expect(sumJson.totals.total).toBe(expectedTotal);
    const rowSum = sumJson.items.reduce((acc: number, r: { total: number }) => acc + r.total, 0);
    expect(rowSum).toBe(expectedTotal);

    // Respeita filtro de dificuldade (ex.: Difícil)
    const hardRes = await fetch(`${baseUrl}/api/admin/questions/summary-by-specialty?difficulty=Dif%C3%ADcil`, {
      headers: { Cookie: admCookie },
    });
    const hardJson = await hardRes.json();
    const hardListRes = await fetch(`${baseUrl}/api/admin/questions?difficulty=Dif%C3%ADcil`, {
      headers: { Cookie: admCookie },
    });
    const hardListJson = await hardListRes.json();
    expect(hardJson.totals.total).toBe(hardListJson.total);

    // Alterar meta de Cardiologia
    const goalRes = await fetch(`${baseUrl}/api/admin/questions/specialty-goals`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: admCookie },
      body: JSON.stringify({ specialtyId: 'cardiologia', goal: 1200 }),
    });
    expect(goalRes.status).toBe(200);

    // Importação e ação em massa atualizam o resumo (cache invalidado)
    const impId = `sum-imp-${Date.now()}`;
    const impRes = await fetch(`${baseUrl}/api/admin/questions/import/batch`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: admCookie },
      body: JSON.stringify({
        duplicateMode: 'upsert',
        isFinalBatch: true,
        items: [
          {
            id: impId,
            specialty_id: 'cardiologia',
            difficulty: 'facil',
            enunciado: 'Questão importada para testar invalidação de resumo.',
            options: [
              { id: 'a', text: 'Alt A' },
              { id: 'b', text: 'Alt B' },
              { id: 'c', text: 'Alt C' },
              { id: 'd', text: 'Alt D' },
            ],
            correct_option_id: 'a',
            explanation: 'Exp',
            status: 'active',
          },
        ],
      }),
    });
    expect(impRes.status).toBe(200);

    const afterImp = await (
      await fetch(`${baseUrl}/api/admin/questions/summary-by-specialty`, { headers: { Cookie: admCookie } })
    ).json();
    expect(afterImp.totals.total).toBe(expectedTotal + 1);
    const cardioRow = afterImp.items.find((r: { specialtyId: string }) => r.specialtyId === 'cardiologia');
    expect(cardioRow.goal).toBe(1200);

    // Ação em massa: desativar a questão importada e conferir redução de ativas
    const prevActive = afterImp.totals.active;
    await fetch(`${baseUrl}/api/admin/questions/bulk`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: admCookie },
      body: JSON.stringify({ ids: [impId], action: 'deactivate' }),
    });
    const afterBulk = await (
      await fetch(`${baseUrl}/api/admin/questions/summary-by-specialty`, { headers: { Cookie: admCookie } })
    ).json();
    expect(afterBulk.totals.active).toBe(prevActive - 1);
  });
});
