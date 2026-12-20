# AGENTS.md — Regras do Projeto EduQ

Antes de qualquer tarefa neste projeto, leia `AGENTS.md` e `LESSONS.md` e registre em uma linha quais lições se aplicam à tarefa atual.

## Regras Fixas

1. **Verificação obrigatória antes de concluir:** Rode `npm run verify` (que executa `lint`, `build`, `test`, `test:data` e `test:e2e`) antes de declarar qualquer tarefa concluída.
2. **Nunca afirmar sem evidência:** Nunca diga "funciona" ou "passou" sem mostrar a saída real dos comandos e testes executados após a última edição.
3. **Zero segredos no código ou logs:** Nunca escreva senhas, tokens, hashes reais ou chaves em código, testes, comentários, logs ou arquivos versionados. Leia credenciais apenas de `.env.local` (ignorado pelo Git) ou variáveis de ambiente em memória nos testes.
4. **Preservar o layout do aluno:** Não altere o layout existente do app do aluno sem pedido explícito; apenas adicione ou corrija funcionalidades de forma compatível.
5. **Regressão obrigatória para cada bug:** Todo bug corrigido deve seguir o ciclo: reproduzir com um teste que falha → corrigir → confirmar o teste passando → registrar uma entrada em `LESSONS.md` (e atualizar `AGENTS.md` se for regra recorrente).
6. **Isolamento dos bancos em testes:** Testes unitários, de API e ponta a ponta (E2E) nunca devem alterar o banco real (`data/eduq.db`) nem usar senhas reais; use apenas bancos SQLite temporários ou modo somente leitura em `test:data`.
7. **Checagem de papel e estado no servidor:** Regras de autorização (`role`, `status`, `mustChangePassword`) devem ser aplicadas no servidor (`/api/admin/*`, `/admin/*` e rotas autenticadas), nunca apenas escondendo botões na interface.
8. **Consentimento LGPD registrado em todo cadastro:** Todo cadastro e alteração de consentimento exige registro append-only em `consent_log` (versão vigente, data UTC, hash de IP e user agent), bloqueando rotas protegidas no servidor enquanto o aceite da versão atual estiver pendente.
9. **Saída de sessão completa:** Todo ponto de saída (app do aluno, Perfil/Configurações, painel admin e telas de bloqueio) deve invalidar a sessão no servidor, apagar o cookie `eduq_session`, limpar o cache local do usuário no `localStorage` e impedir reabertura pelo botão voltar.
10. **Taxonomia estável e mesclagem segura:** Nós em `taxonomy_nodes` usam ID estável (`tax-<uuid>` / `area-*`), nunca o nome; `area_id` do JSON nunca é fonte de verdade (use `specialty_area_map`); mesclagens são sempre transacionais, com pré-visualização e confirmação do admin; questões geradas por IA entram sempre como `origin = 'ia'` e `status = 'review'`.
