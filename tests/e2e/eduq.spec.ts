import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import { expect, test, type Page } from '@playwright/test';
import { startE2eServer, type E2eServerHandle } from './e2eServer.js';

const ADMIN_EMAIL = 'kayquegusmao@gmail.com';
const REAL_DB_PATH = path.resolve(import.meta.dirname, '../../data/eduq.db');

function getSample4And5OptionQuestions() {
  const db = new Database(REAL_DB_PATH, { readonly: true });
  try {
    const r4 = db
      .prepare(
        "SELECT id, stem, options_json, correct_option_id FROM questions WHERE status = 'active' AND json_array_length(options_json) = 4 LIMIT 1"
      )
      .get() as { id: string; stem: string; options_json: string; correct_option_id: string };
    const r5 = db
      .prepare(
        "SELECT id, stem, options_json, correct_option_id FROM questions WHERE status = 'active' AND json_array_length(options_json) = 5 LIMIT 1"
      )
      .get() as { id: string; stem: string; options_json: string; correct_option_id: string };

    const format = (r: { id: string; stem: string; options_json: string; correct_option_id: string }) => {
      const opts = JSON.parse(r.options_json) as Array<{ id: string }>;
      const correct = r.correct_option_id.toUpperCase();
      const wrong = opts.find((o) => o.id.toUpperCase() !== correct)?.id.toUpperCase() || 'A';
      return { id: r.id, stemSnippet: r.stem.slice(0, 45), correctLetter: correct, wrongLetter: wrong };
    };

    return { q4: format(r4), q5: format(r5) };
  } finally {
    db.close();
  }
}

function attachConsoleErrorGuard(page: Page, allow403Ref: { allow: boolean }) {
  const errors: string[] = [];
  page.on('pageerror', (err) => {
    errors.push(`pageerror: ${err.message}`);
  });
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const txt = msg.text();
      if (allow403Ref.allow && txt.includes('403')) return;
      errors.push(`console.error: ${txt}`);
    }
  });
  return errors;
}

async function skipToAuth(page: Page) {
  await page.locator('main').first().click({ timeout: 5000 }).catch(() => {});
  const skipBtn = page.getByRole('button', { name: 'Pular' });
  const loginTab = page.getByRole('tab', { name: 'Entrar' });
  await Promise.race([
    skipBtn.waitFor({ state: 'visible', timeout: 5000 }).catch(() => {}),
    loginTab.waitFor({ state: 'visible', timeout: 5000 }).catch(() => {}),
  ]);
  if (await skipBtn.isVisible()) {
    await skipBtn.click();
  }
  await expect(loginTab).toBeVisible();
}

test.describe('EduQ Ponta a Ponta (Playwright)', () => {
  let srv: E2eServerHandle;
  const studentEmail = `e2e.aluno.${Date.now()}@teste.local`;
  const studentPass = `Stud_${Date.now()}!Aa`;

  test.beforeAll(async () => {
    const ephemeralAdminPass = `Pw_${crypto.randomBytes(12).toString('hex')}`;
    srv = await startE2eServer(ephemeralAdminPass);
  });

  test.afterAll(async () => {
    if (srv) await srv.stop();
  });

  test('visitante sem login em /admin redireciona para login; fluxo completo do aluno com persistência após reload; e bloqueio 403', async ({
    page,
  }) => {
    const allow403Ref = { allow: false };
    const consoleErrors = attachConsoleErrorGuard(page, allow403Ref);
    const { q4, q5 } = getSample4And5OptionQuestions();

    // 1. Visitante sem sessão tentando acessar /admin -> redirecionado para /?next=%2Fadmin
    await page.goto(`${srv.baseUrl}/admin`);
    await expect(page).toHaveURL(/\?next=%2Fadmin/);
    await skipToAuth(page);

    // 2. Cadastro do aluno temporário (botão só habilita com aceite LGPD)
    await page.getByRole('tab', { name: 'Criar conta' }).click();
    await page.getByLabel('Nome completo').fill('Aluno E2E Temporário');
    await page.getByRole('textbox', { name: 'E-mail' }).fill(studentEmail);
    await page.locator('input[type="password"]').fill(studentPass);
    await page.getByLabel('Prova-alvo').selectOption('revalida');
    const createBtn = page.getByRole('button', { name: 'Criar conta gratuita' });
    await expect(createBtn).toBeDisabled();
    await page.getByLabel(/Li e aceito os/).check();
    await expect(createBtn).toBeEnabled();
    await createBtn.click();

    await expect(page.getByRole('heading', { name: 'Personalize sua meta diária' })).toBeVisible();
    await page.getByRole('button', { name: 'Salvar metas e começar' }).click();
    await expect(page.getByRole('heading', { name: /Olá, Aluno E2E/ })).toBeVisible();

    // 3. Aluno comum NÃO vê o botão "Painel Admin"
    await expect(page.getByRole('button', { name: 'Painel Admin' })).toHaveCount(0);

    // 4. Resolver questão de 5 alternativas: errar de propósito, favoritar e ver gabarito comentado
    await page.getByRole('button', { name: 'Questões', exact: true }).click();
    await expect(page.getByText('6.351 questões encontradas')).toBeVisible();
    await page.getByPlaceholder('Buscar por tema, doença ou banca...').fill(q5.stemSnippet);
    await page.locator('article').filter({ hasText: q5.stemSnippet }).first().click();

    await expect(page.getByRole('radio')).toHaveCount(5);
    await page.getByRole('radio').filter({ hasText: new RegExp(`^${q5.wrongLetter}`) }).first().click();
    await page.getByRole('button', { name: 'Responder' }).click();

    await expect(page.getByRole('heading', { name: /Incorreta/ })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Explicação' })).toBeVisible();
    await page.getByRole('button', { name: 'Favoritar', exact: true }).click();

    // 5. Voltar ao banco e resolver questão de 4 alternativas
    await page.getByRole('button', { name: 'Voltar' }).click();
    await page.getByRole('button', { name: 'Voltar' }).click();
    await page.getByPlaceholder('Buscar por tema, doença ou banca...').fill(q4.stemSnippet);
    await page.locator('article').filter({ hasText: q4.stemSnippet }).first().click();

    await expect(page.getByRole('radio')).toHaveCount(4);
    await page.getByRole('radio').filter({ hasText: new RegExp(`^${q4.correctLetter}`) }).first().click();
    await page.getByRole('button', { name: 'Responder' }).click();
    await expect(page.getByRole('heading', { name: 'Você acertou!' })).toBeVisible();

    // 6. Verificar Caderno de erros e Favoritas
    await page.getByRole('button', { name: 'Voltar' }).click();
    await page.getByRole('button', { name: 'Voltar' }).click();
    await page.getByRole('button', { name: 'Caderno de erros' }).click();
    await expect(page.getByText(/[12] quest(ão|ões) para revisar/)).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Cardiologia' })).toBeVisible();

    await page.getByRole('button', { name: 'Favoritas e anotações' }).click();
    await expect(page.getByRole('tab', { name: 'Favoritas (1)' })).toBeVisible();

    // 7. Montar e finalizar um simulado
    await page.getByRole('button', { name: 'Simulados', exact: true }).click();
    await page.getByRole('button', { name: '10', exact: true }).click();
    await page.getByRole('button', { name: 'Iniciar simulado' }).click();
    await expect(page.getByText('Questão 1 de 10')).toBeVisible();
    await page.locator('main button').filter({ hasText: /^A/ }).first().click();
    await page.getByRole('button', { name: 'Finalizar' }).click();
    await page.getByRole('button', { name: 'Encerrar' }).click();
    await expect(page.getByRole('heading', { name: 'Resultado do simulado' })).toBeVisible();

    // 8. Recarregar a página e confirmar que dados persistem no servidor
    await page.reload();
    await page.locator('main').first().click({ timeout: 5000 }).catch(() => {});
    await expect(page.getByRole('heading', { name: /Olá, Aluno E2E/ })).toBeVisible();
    await page.getByRole('button', { name: 'Favoritas e anotações' }).click();
    await expect(page.getByRole('tab', { name: 'Favoritas (1)' })).toBeVisible();
    await page.getByRole('button', { name: 'Caderno de erros' }).click();
    await expect(page.getByText(/[12] quest(ão|ões) para revisar/)).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Cardiologia' })).toBeVisible();

    // 9. Aluno comum tentando acessar /admin leva 403
    allow403Ref.allow = true;
    const adminResp = await page.goto(`${srv.baseUrl}/admin`);
    expect(adminResp?.status()).toBe(403);
    await expect(page.getByRole('heading', { name: '403 — Acesso negado' })).toBeVisible();

    expect(consoleErrors).toEqual([]);
  });

  test('fluxo completo do admin: Painel Admin, Modo Aluno e volta, editar questão, importar JSON, alterar papel e Saúde do sistema', async ({
    page,
  }) => {
    const allow403Ref = { allow: false };
    const consoleErrors = attachConsoleErrorGuard(page, allow403Ref);

    // Criar um aluno alvo temporário para testar alteração de papel
    const targetEmail = `e2e.target.${Date.now()}@teste.local`;
    await page.request.post(`${srv.baseUrl}/api/auth/register`, {
      data: {
        name: 'Alvo Papel E2E',
        email: targetEmail,
        password: 'TargetPass!123',
        acceptTerms: true,
      },
    });
    await page.request.post(`${srv.baseUrl}/api/auth/logout`);

    // Login como Admin via /admin -> redireciona e volta ao painel após login
    await page.goto(`${srv.baseUrl}/admin`);
    await skipToAuth(page);
    await page.getByLabel('E-mail').fill(ADMIN_EMAIL);
    await page.locator('input[type="password"]').fill(srv.adminPass);
    await page.getByRole('button', { name: 'Entrar' }).click();

    await expect(page.getByRole('heading', { name: 'Visão geral da plataforma' })).toBeVisible();

    // Alternar para Modo Aluno, ver barra fixa e botão Painel Admin, e voltar
    await page.getByRole('button', { name: 'Ver como aluno' }).click();
    await expect(page.getByText('Você está vendo como aluno')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Painel Admin' })).toBeVisible();
    await page.getByRole('button', { name: 'Voltar ao painel' }).click();
    await expect(page.getByRole('heading', { name: 'Visão geral da plataforma' })).toBeVisible();

    // Editar questão
    await page.getByRole('button', { name: 'Questões', exact: true }).click();
    await page.getByRole('button', { name: 'Editar', exact: true }).first().click();
    await expect(page.getByRole('heading', { name: 'Editar questão' })).toBeVisible();
    await page.getByRole('button', { name: 'Revalida' }).click();
    await page.getByRole('button', { name: 'Publicar' }).click();
    await expect(page.getByRole('heading', { name: 'Gestão de questões' })).toBeVisible();

    // Importar JSON de teste com 1 nova, 1 duplicata (com uma questão existente) e 1 erro
    const existingList = await (await page.request.get(`${srv.baseUrl}/api/admin/questions?limit=1`)).json();
    const existingId = existingList.items[0].id;
    const importFile = path.join(os.tmpdir(), `eduq-pw-import-${Date.now()}.json`);
    fs.writeFileSync(
      importFile,
      JSON.stringify([
        {
          id: `e2e-new-${Date.now()}`,
          specialty_id: 'cardiologia',
          difficulty: 'facil',
          enunciado: 'Questão nova criada no teste E2E de importação.',
          options: [
            { id: 'a', text: 'Alternativa A' },
            { id: 'b', text: 'Alternativa B' },
            { id: 'c', text: 'Alternativa C' },
            { id: 'd', text: 'Alternativa D' },
          ],
          correct_option_id: 'a',
          explanation: 'Explicação E2E',
          exams: ['enamed'],
        },
        {
          id: existingId,
          specialty_id: 'cardiologia',
          difficulty: 'media',
          enunciado: 'Questão duplicada no teste E2E de importação.',
          options: [
            { id: 'a', text: 'A1' },
            { id: 'b', text: 'B1' },
            { id: 'c', text: 'C1' },
            { id: 'd', text: 'D1' },
          ],
          correct_option_id: 'b',
          explanation: 'Explicação duplicada',
        },
        {
          id: 'e2e-invalid',
          enunciado: '',
          options: [],
          correct_option_id: 'z',
        },
      ]),
      'utf8'
    );

    try {
      await page.getByRole('button', { name: 'Importar & Exportar' }).click();
      await page.locator('input[type="file"]').setInputFiles(importFile);
      await expect(page.getByText(/Duplicadas \(ID já existe\)/)).toBeVisible();
      await page.getByRole('button', { name: /Iniciar importação/ }).click();
      await expect(page.getByText(/Relatório final:/)).toBeVisible();
    } finally {
      if (fs.existsSync(importFile)) fs.unlinkSync(importFile);
    }

    // Alterar papel do usuário temporário e visualizar histórico de consentimentos
    await page.getByRole('button', { name: 'Usuários', exact: true }).click();
    await page.getByPlaceholder('Buscar por nome ou e-mail...').fill(targetEmail);
    await page.getByRole('button', { name: new RegExp(targetEmail) }).click();
    await expect(page.getByText('Histórico de consentimentos (LGPD · somente leitura)')).toBeVisible();
    const roleSelect = page.locator('label', { hasText: 'Papel' }).locator('select');
    await roleSelect.selectOption('moderador');
    await expect(page.getByText('Usuário atualizado.')).toBeVisible();

    // Abrir Saúde do sistema (somente admin) e rodar checagens ao vivo
    await page.getByRole('button', { name: 'Saúde do sistema' }).click();
    await expect(page.getByRole('heading', { name: 'Saúde do sistema' })).toBeVisible();
    await page.getByRole('button', { name: 'Rodar checagens agora' }).click();
    await expect(page.getByText(/Checagens de dados concluídas/)).toBeVisible();

    // Sair pelo menu do perfil na barra superior do admin
    await page.getByRole('button', { name: 'Menu do perfil' }).click();
    await page.getByRole('menuitem', { name: 'Sair' }).click();
    await expect(page.getByRole('tab', { name: 'Entrar' })).toBeVisible();

    expect(consoleErrors).toEqual([]);
  });

  test('LGPD e Logout: páginas públicas /termos e /privacidade, botão Criar conta exige aceite, logout limpa sessão e botão voltar não reabre o app', async ({
    page,
  }) => {
    const allow403Ref = { allow: false };
    const consoleErrors = attachConsoleErrorGuard(page, allow403Ref);

    // 1. Páginas públicas acessíveis sem login
    await page.goto(`${srv.baseUrl}/termos`);
    await expect(page.getByRole('heading', { name: 'Termos de Uso — EduQ' })).toBeVisible();
    await expect(page.getByText(/revisão jurídica/i)).toBeVisible();
    await expect(page.getByText(/\[PREENCHER/).first()).toBeVisible();

    await page.goto(`${srv.baseUrl}/privacidade`);
    await expect(page.getByRole('heading', { name: 'Política de Privacidade — EduQ' })).toBeVisible();

    // 2. Cadastro só habilita com aceite obrigatório; opcional fica desmarcado
    await page.goto(`${srv.baseUrl}/`);
    await skipToAuth(page);
    await page.getByRole('tab', { name: 'Criar conta' }).click();

    const termsCheckbox = page.getByLabel(/Li e aceito os/);
    const marketingCheckbox = page.getByLabel(/Quero receber novidades e comunicados/);
    const signupBtn = page.getByRole('button', { name: 'Criar conta gratuita' });

    await expect(termsCheckbox).not.toBeChecked();
    await expect(marketingCheckbox).not.toBeChecked();
    await expect(signupBtn).toBeDisabled();

    const lgpdEmail = `e2e.lgpd.${Date.now()}@teste.local`;
    await page.getByLabel('Nome completo').fill('Aluno LGPD E2E');
    await page.getByRole('textbox', { name: 'E-mail' }).fill(lgpdEmail);
    await page.locator('input[type="password"]').fill('LgpdPass!123');
    await expect(signupBtn).toBeDisabled();

    await termsCheckbox.check();
    await expect(signupBtn).toBeEnabled();
    await signupBtn.click();

    await expect(page.getByRole('heading', { name: 'Personalize sua meta diária' })).toBeVisible();
    await page.getByRole('button', { name: 'Salvar metas e começar' }).click();
    await expect(page.getByRole('heading', { name: /Olá, Aluno LGPD/ })).toBeVisible();

    // 3. Acessar Configurações > Privacidade e testar logout
    await page.getByRole('button', { name: 'Configurações', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Privacidade' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Baixar meus dados' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Excluir minha conta' })).toBeVisible();

    await page.getByRole('button', { name: 'Sair', exact: true }).click();
    await expect(page.getByRole('tab', { name: 'Entrar' })).toBeVisible();

    // Verificar cache limpo no localStorage e que o botão voltar não reabre o app
    const remainingUserCacheKeys = await page.evaluate(() =>
      Object.keys(localStorage).filter((k) => k.startsWith('eduq_user_cache'))
    );
    expect(remainingUserCacheKeys).toEqual([]);

    await page.goBack();
    await expect(page.getByRole('tab', { name: 'Entrar' })).toBeVisible();

    const apiAfterLogout = await page.request.get(`${srv.baseUrl}/api/me/state`);
    expect(apiAfterLogout.status()).toBe(401);

    expect(consoleErrors).toEqual([]);
  });

  test('Árvore de taxonomia: aluno alterna Lista/Árvore, resolve tema; admin vê Mapa de lacunas e cria questão a partir de um nó', async ({
    page,
  }) => {
    const allow403Ref = { allow: false };
    const consoleErrors = attachConsoleErrorGuard(page, allow403Ref);

    // 1. Login como Admin
    await page.goto(`${srv.baseUrl}/`);
    await skipToAuth(page);
    await page.getByLabel('E-mail').fill(ADMIN_EMAIL);
    await page.locator('input[type="password"]').fill(srv.adminPass);
    await page.getByRole('button', { name: 'Entrar' }).click();
    await expect(page.getByRole('heading', { name: /Olá,/ })).toBeVisible();

    // 2. Aluno alterna Lista | Árvore, expande uma área e clica em "Resolver este tema"
    await page.getByRole('button', { name: 'Questões', exact: true }).click();
    await page.getByRole('tab', { name: 'Árvore' }).click();
    await expect(page.getByText(/questões na árvore/)).toBeVisible();
    await page.getByRole('button', { name: /Clínica Médica/ }).first().click();
    await page.getByRole('button', { name: 'Resolver este tema' }).first().click();
    await expect(page.getByText(/Questão 1 de/)).toBeVisible();
    await page.getByRole('radio').first().click();
    await page.getByRole('button', { name: 'Responder' }).click();
    await expect(page.getByRole('heading', { name: 'Explicação' })).toBeVisible();

    // 3. Admin abre Painel Admin > Questões, testa Painel Resumo por Especialidade, depois Árvore > Mapa de lacunas
    await page.goto(`${srv.baseUrl}/admin`);
    await expect(page.getByRole('heading', { name: 'Visão geral da plataforma' })).toBeVisible();
    await page.getByRole('button', { name: 'Questões', exact: true }).click();

    // Painel Resumo por Especialidade na aba Tabela
    await expect(page.getByRole('heading', { name: 'Resumo por especialidade' })).toBeVisible();
    await expect(page.getByText(/Total geral: /).first()).toBeVisible();

    // Clicar em uma especialidade filtra a tabela e exibe chip ativo
    await page.getByRole('button', { name: 'Cardiologia', exact: true }).first().click();
    await expect(page.getByRole('button', { name: /Especialidade: Cardiologia/ })).toBeVisible();

    // Alterar meta da especialidade
    await page.getByRole('button', { name: 'Editar meta' }).first().click();
    const goalInput = page.locator('input[aria-label^="Meta de questões para"]').first();
    await goalInput.fill('250');
    await page.getByRole('button', { name: 'Salvar', exact: true }).click();
    await expect(page.getByText('Meta da especialidade atualizada.')).toBeVisible();

    // Conferir CSV de resumo via endpoint
    const csvResp = await page.request.get(`${srv.baseUrl}/api/admin/questions/summary-by-specialty/export?format=csv`);
    expect(csvResp.status()).toBe(200);
    const csvBody = await csvResp.text();
    expect(csvBody).toContain('especialidade');
    expect(csvBody).toContain('Cardiologia');

    // Remover chip de filtro
    await page.getByRole('button', { name: /Especialidade: Cardiologia/ }).click();

    // Árvore > Mapa de lacunas
    await page.getByRole('tab', { name: 'Árvore' }).click();
    await expect(page.getByRole('link', { name: 'Exportar lacunas (CSV)' })).toBeVisible();
    await page.getByRole('tab', { name: 'Mapa de lacunas' }).click();
    await expect(page.getByRole('columnheader', { name: 'Caminho do tema' })).toBeVisible();
    await page.getByRole('button', { name: '+ Nova questão' }).first().click();
    await expect(page.getByRole('heading', { name: 'Nova questão' })).toBeVisible();

    expect(consoleErrors).toEqual([]);
  });
});
