# LESSONS.md — Registro de Erros e Aprendizados

Formato padrão:
- **Data** | **Sintoma** | **Causa raiz** | **Correção** | **Teste que protege**

---

### 2026-12-19 — Diferenciação entre 401 e 403 em `/admin` e `/api/admin/*`
- **Data:** 2026-12-19
- **Sintoma:** Visitante sem sessão via HTML recebia página estática 401 em `/admin` sem voltar ao login, ou endpoints `/api/admin/*` corriam risco de redirecionar HTML em vez de responder JSON.
- **Causa raiz:** Ausência de separação explícita entre requisições de página (`Accept: text/html`) e chamadas de API (`/api/admin/*`) no middleware de proteção.
- **Correção:** `/admin` e `/admin/*` sem sessão redirecionam (`302`) para `/?next=...` quando aceitam HTML e retornam ao painel após login autorizado; alunos logados recebem `403`. Todas as rotas `/api/admin/*` respondem `401` (sem sessão) ou `403` (papel não autorizado) em JSON, sem redirecionar.
- **Teste que protege:** `tests/api/auth-rbac.test.ts` e `tests/e2e/eduq.spec.ts`

### 2026-12-19 — `mustChangePassword` precisa bloquear no servidor, não só na interface
- **Data:** 2026-12-19
- **Sintoma:** Usuário com `mustChangePassword = true` era redirecionado na interface para trocar a senha, mas ainda conseguia chamar endpoints da API diretamente via cookie de sessão.
- **Causa raiz:** O middleware `requireAuth` validava apenas a sessão e o status ativo, sem checar `mustChangePassword`.
- **Correção:** Adicionada checagem no servidor (`requirePasswordChanged` em `requireAuth` / middlewares das rotas protegidas) retornando `403` com código `PASSWORD_CHANGE_REQUIRED` para todas as rotas protegidas, exceto `POST /api/auth/change-password`, `POST /api/auth/logout` e `GET /api/auth/me`.
- **Teste que protege:** `tests/api/auth-rbac.test.ts`

### 2026-12-19 — Combinação booleana de filtros (OU dentro do grupo, E entre grupos)
- **Data:** 2026-12-19
- **Sintoma:** Selecionar múltiplas especialidades ou múltiplas provas poderia restringir demais (E) ou ignorar outros grupos de filtros.
- **Causa raiz:** Queries SQL ou filtros locais montados com `AND` entre valores do mesmo grupo.
- **Correção:** `QuestionRepository.list` e `QuestionBankScreen`/`ExamBuilderScreen` aplicam `OR` dentro de cada grupo (provas, especialidades, dificuldades, bancas, anos) e `AND` entre grupos distintos, além de avisar no simulado quando o total disponível é menor que o solicitado.
- **Teste que protege:** `tests/unit/filters.test.ts`

### 2026-12-19 — Campos `board` (banca) e `year` (ano) nulos
- **Data:** 2026-12-19
- **Sintoma:** Questões importadas sem `source` (2.271 no banco) ou sem `year` (6.226 no banco) exibiam `null` ou espaço em branco na interface.
- **Causa raiz:** O JSON `banco_revalida_limpo.json` possui `source: null` e `year: null` na maioria dos registros.
- **Correção:** Normalização e exibição padrão como `"Sem informação"` tanto nos filtros/listagens quanto nos cards e telas de resolução do aluno.
- **Teste que protege:** `tests/unit/questionMapper.test.ts` e `tests/data/bankIntegrity.test.ts`

### 2026-12-19 — Questões com 4 ou 5 alternativas e explicação por alternativa incompleta
- **Data:** 2026-12-19
- **Sintoma:** Pressupor sempre 5 alternativas (A–E) ou exigir explicação para todas as alternativas quebrava 186 questões com 4 alternativas e 431 questões com `alternative_explanations` parcial.
- **Causa raiz:** O banco real possui 186 questões com 4 opções (`a`–`d`) e explicações parciais por alternativa.
- **Correção:** Renderização dinâmica das opções (`question.options.map`) e fallback textual amigável na `ExplanationScreen` quando `wrongReason` estiver ausente; validação aceita 4 ou 5 alternativas sem repetição e com gabarito contido nelas.
- **Teste que protege:** `tests/unit/questionValidator.test.ts`, `tests/data/bankIntegrity.test.ts` e `tests/e2e/eduq.spec.ts`

### 2026-12-19 — Dificuldade nula não deve exibir selo de erro/vermelho
- **Data:** 2026-12-19
- **Sintoma:** Questões com `difficulty: null` (2 registros no banco real) caíam no `else` de `Difícil` e exibiam badge vermelho vazio.
- **Causa raiz:** Condicional binária/ternária sem tratamento explícito para `difficulty === null`.
- **Correção:** Quando `difficulty` é `null`, o badge usa estilo neutro com `"Sem informação"` (ou é omitido quando aplicável), sem aplicar cor de `Difícil`.
- **Teste que protege:** `tests/unit/questionMapper.test.ts` e `tests/data/bankIntegrity.test.ts`

### 2026-12-19 — Seed e importação devem ser idempotentes
- **Data:** 2026-12-19
- **Sintoma:** Rodar o seed do admin ou a importação do banco mais de uma vez não pode duplicar registros nem sobrescrever/apagar classificações acidentalmente.
- **Causa raiz:** Scripts não idempotentes duplicam linhas ou falham por violação de `UNIQUE` na segunda execução.
- **Correção:** `seedAdmin.ts` faz upsert normalizando e-mail para minúsculas; `importQuestions.ts` e a importação em lote fazem upsert pelo `id` em lotes de 500, preservando `exams` válidas e ignorando slugs desconhecidos com aviso.
- **Teste que protege:** `tests/api/seed-import.test.ts`

### 2026-12-20 — Consentimento LGPD obrigatório e saída limpa de sessão
- **Data:** 2026-12-20
- **Sintoma:** Cadastro sem validação de consentimento no servidor, usuários existentes sem registro de aceite dos termos vigentes e saída de sessão sem limpeza completa do cache local/navegação.
- **Causa raiz:** Ausência de tabela append-only `consent_log`, ausência de bloqueio de versão vigente no middleware e pontos de saída incompletos entre app do aluno e painel admin.
- **Correção:** Todo cadastro exige `acceptTerms: true` no servidor e registra `termos_privacidade` e `comunicados` em `consent_log` (append-only); usuários sem aceite da versão vigente ficam bloqueados no servidor (`TERMS_ACCEPTANCE_REQUIRED`) até aceitar; todo ponto de saída (`AppShell`, `ProfileScreen`, `SettingsScreen`, `AdminPanel`, `ForcePasswordChangeScreen`, `ConsentRequiredScreen`) invalida a sessão no servidor, limpa o cookie `eduq_session`, limpa o cache do `localStorage` e redireciona para o login sem reabrir pelo botão voltar.
- **Teste que protege:** `tests/api/auth-rbac.test.ts` e `tests/e2e/eduq.spec.ts`

### 2026-12-20 — Taxonomia em árvore com IDs estáveis e mesclagem transacional
- **Data:** 2026-12-20
- **Sintoma:** Navegação plana no banco de questões dificultava identificar lacunas por tema, e usar nomes ou `area_id` do JSON gerava inconsistências e duplicatas.
- **Causa raiz:** Ausência de tabela hierárquica `taxonomy_nodes` com IDs estáveis independentes do nome e mapeamento editável `specialty_area_map`.
- **Correção:** Criadas `taxonomy_nodes` (IDs `tax-<uuid>`, `aliases`, `merged_into_id`) e `specialty_area_map`, populadas de forma idempotente sem usar `area_id` do JSON. Questões sem subespecialidade/tema entram em `"Sem classificação"`. Mesclagens sempre exigem pré-visualização e confirmação do admin, rodando em transação única e preservando totais. Questões geradas por IA entram sempre com `origin = 'ia'` e `status = 'review'`.
- **Teste que protege:** `tests/api/taxonomy.test.ts` e `tests/e2e/eduq.spec.ts`

### 2026-12-20 — Números do painel admin vêm sempre de consulta agregada
- **Data:** 2026-12-20
- **Sintoma:** Risco de divergência entre o total exibido no resumo por especialidade e a listagem real após importações, edições ou ações em massa.
- **Causa raiz:** Contagens fixas no código, consultas separadas (N+1) ou cache sem invalidação em mutações.
- **Correção:** `GET /api/admin/questions/summary-by-specialty` usa uma única consulta SQL agregada compartilhando `buildFilterClauses` com a listagem, incluindo `Sem especialidade` para registros sem `specialty_id`, e invalida o cache curto em toda mutação (`save`, `upsertBatch`, `bulkUpdate`, `bulkUpdateExams`, `deleteMany`, `addReport`, metas e mesclagens).
- **Teste que protege:** `tests/api/taxonomy.test.ts` e `tests/e2e/eduq.spec.ts`
