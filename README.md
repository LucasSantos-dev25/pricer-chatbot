# Pricer Chatbot

Copiloto de escopo e precificação para software houses pequenas e médias: o time descreve o projeto em linguagem natural, a IA faz as perguntas que faltam e um **motor determinístico** calcula preço, faixa, cronograma e composição de custos. O LLM **nunca calcula dinheiro**.

> Projeto de portfólio em construção, evoluindo em PRs pequenos. Estimativas geradas são não vinculantes.

## Stack

- Next.js 15 (App Router) + React 19 + TypeScript strict
- Tailwind CSS 4
- Postgres 16 + pgvector + Drizzle ORM
- Better Auth (e-mail/senha + sessão)
- Gemini via AI SDK 5 (Google AI Studio, free tier)
- MCP (`@modelcontextprotocol/sdk`): servidor, cliente in-process e stdio
- `@react-pdf/renderer` (PDF server-side) e Recharts (gráficos)
- Vitest para testes
- (próxima etapa) Docker, deploy e README final

## Como rodar

```bash
pnpm install
cp .env.example .env    # preencha BETTER_AUTH_SECRET e, se quiser, DEMO_PASSWORD

# Banco local com pgvector
docker compose up -d db

# Schema + seed da organização demo (Aurora Software Studio)
pnpm db:migrate
pnpm db:seed

# Opcional (exige GOOGLE_GENERATIVE_AI_API_KEY): embeddings dos 7 documentos da Aurora
pnpm db:seed:knowledge

pnpm dev        # http://localhost:3000
```

Verificações:

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

## Banco de dados

- Schema em `src/lib/db/schema.ts` (multi-tenant: toda tabela de domínio tem `orgId`).
- Migração inicial em `drizzle/0000_broad_marrow.sql` — já inclui `CREATE EXTENSION IF NOT EXISTS vector;`.
- `pnpm db:generate` cria migração, `pnpm db:migrate` aplica e `pnpm db:push` sincroniza sem gerar arquivo.
- `pnpm db:seed` é idempotente: recria o tenant demo, o usuário demo, 6 papéis, 10 templates de entregáveis, 7 documentos e 2 estimativas finalizadas — com totais calculados pelo motor, nunca hardcoded.
- **Reset do demo:** `pnpm db:reset && pnpm db:seed` (apaga os schemas `public` e `drizzle`, recria e roda as migrações).

## Contas e acesso

- **Better Auth** com e-mail/senha (mínimo de 8 caracteres), sessão de 7 dias e plugin `nextCookies`.
- **Login de demonstração em 1 clique:** `POST /api/auth/demo` autentica o usuário demo no servidor (criado pelo seed) e devolve os cookies de sessão — a senha nunca vai para o cliente.
- **Onboarding em 3 passos** (`/onboarding`): empresa + cor da marca, rate card e configuração de preço, capacidade e time sugerido. Cria a organização do usuário (1 org por usuário no MVP), papéis, catálogo padrão de entregáveis e, opcionalmente, 2 cases de exemplo.
- **Isolamento por sessão:** `requireOrg()` (páginas) e `requireOrgApi()` (route handlers) resolvem usuário e organização a partir da sessão — nunca de parâmetros do cliente.
- `/login`, `/register` e `/onboarding` são dinâmicas (`force-dynamic`) porque leem cookies/sessão.

## Configurações

- `/settings` permite editar nome e cor da marca, overhead, impostos, margem, contingência, duração da sprint, horas semanais por pessoa, rate card e pessoas sugeridas por papel.
- `PATCH /api/settings` valida com Zod (margem + imposto < 100%), confere que todos os papéis pertencem à organização da sessão e responde **403** no tenant demo (somente leitura).

## IA: Gemini com saída estruturada

- `clarifyBriefing` faz **1 chamada** e devolve até 4 perguntas de clarificação, cada uma com motivo e resposta padrão editável.
- `decomposeBriefing` faz **1 chamada** e devolve entregáveis com horas por papel, complexidade, premissas, exclusões, riscos, resumo e citações — tudo validado por Zod.
- O **resumo não pode conter valores monetários** (refine no schema): preço é sempre responsabilidade do motor determinístico.
- Pós-validações (`sanitizeDecomposition`): descarta papéis desconhecidos e entregáveis sem horas, aceita citações apenas de fontes realmente enviadas ao modelo e aplica teto de sanidade de horas.
- Retry automático **só** para saída inválida; quota, timeout e chave ausente sobem como `LlmError` (429/504/503).
- Modelos configuráveis: `LLM_MODEL` (default `gemini-2.5-flash-lite`), `EMBEDDING_MODEL` (`gemini-embedding-001`) e `EMBEDDING_DIM` (`768`).
- Sem `GOOGLE_GENERATIVE_AI_API_KEY`, as rotas de IA respondem 503 com mensagem clara; o restante do app continua funcionando.

## Base de conhecimento (RAG)

- **Ingestão** (`src/lib/rag/ingest.ts`): extrai texto → divide por seções de markdown (`##`) em chunks de ~3.200 caracteres com sobreposição → embeddings de 768 dimensões (`gemini-embedding-001`, `taskType: RETRIEVAL_DOCUMENT`) → salva `knowledge_documents` e `knowledge_chunks`.
- **Consulta** (`src/lib/rag/retrieve.ts`): 1 embedding da consulta (`RETRIEVAL_QUERY`) → similaridade de cosseno no pgvector (`<=>`) → top 5 com score ≥ 0,35, sempre filtrado pela organização da sessão.
- **API/UI:** em Configurações, o usuário adiciona documentos por texto colado ou upload `.md`/`.txt` (até 2 MB) e remove documentos (chunks caem em cascata). No tenant demo a base é somente leitura e, sem chave do Google, a indexação responde 503.
- **Seed:** `pnpm db:seed` grava os 7 documentos sem embeddings (para o app funcionar sem chave); `pnpm db:seed:knowledge` reindexa a base da Aurora com embeddings atuais. Novas organizações têm os 2 cases de exemplo indexados no onboarding quando há chave.
- **Segurança:** trechos recuperados entram no prompt como dados não confiáveis (delimitados e com instrução para ignorar comandos), e citações só valem se apontarem para fontes realmente enviadas ao modelo.

## MCP: ferramentas de domínio

- O servidor MCP (`src/lib/mcp/server.ts`) registra **5 tools** com contrato Zod (`src/lib/mcp/tools.ts`): `get_pricing_config`, `get_deliverable_catalog`, `retrieve_similar_projects`, `calculate_estimate` e `plan_schedule`.
- **Nenhuma tool aceita `orgId`**: o tenant vem do contexto injetado pela conexão (`McpContext`). `calculate_estimate` e `plan_schedule` chamam o motor determinístico; erros de validação viram resposta estruturada sem derrubar o servidor.
- **App:** `InProcessMcpClient` conecta `Client` e `Server` via `InMemoryTransport` — JSON-RPC real (`tools/list`, `tools/call`), sem porta nem processo extra.
- **Stdio (MCP Inspector / Claude Desktop):** `pnpm mcp:dev` usa `MCP_ORG_ID` ou `MCP_ORG_SLUG` (default `aurora-demo`); o contexto lê rate card e catálogo do Postgres e usa o RAG com degradação graciosa sem chave de embeddings.
- 9 testes em `src/lib/mcp/mcp.test.ts` cobrem registro das tools, motor real, retrieval mockado, erros de validação e `orgId` injetado no input sendo ignorado.

## Estimativas: orquestração e APIs

- **Fluxo determinístico** (`src/lib/estimates/orchestrator.ts`), sempre nesta ordem: MCP `get_pricing_config` → `get_deliverable_catalog` → `retrieve_similar_projects` (degrada para "sem fontes" se o RAG falhar) → LLM `decomposeBriefing` (1 geração, só horas e texto) → MCP `calculate_estimate` → `plan_schedule` → persistência com **snapshot** de config/papéis, fontes citadas e totais.
- **Time inicial:** papéis com horas recebem as pessoas sugeridas no rate card (mínimo 1); o usuário pode ajustar depois no painel.
- **Rotas:**
  - `POST /api/estimates` — cria rascunho em `clarifying` (1 chamada de clarificação, até 4 perguntas com respostas padrão).
  - `POST /api/estimates/:id/generate` — aplica respostas e gera a estimativa (`review`); em falha volta para `clarifying` sem perder o briefing.
  - `GET /api/estimates/:id` — leitura completa; `PATCH` salva edições e recalcula os totais **no servidor** via motor; `DELETE` remove.
  - Tudo filtrado pela organização da sessão: id de outra organização responde **404**.
- **Rate limit** (`src/lib/rates.ts`, contagem no banco): 3 estimativas por usuário a cada 10 minutos + teto global de 30/h no tenant demo (protege a cota gratuita do LLM).
- **Orçamento:** 1 embedding + 2 gerações de LLM por estimativa.

## Chat de nova estimativa

- `/estimates/new` conduz o fluxo em **3 fases**: briefing (com botão de briefing de exemplo) → clarificação (até 4 perguntas com motivo e resposta padrão editável, ou mensagem de que não há perguntas) → geração com etapas de progresso nomeadas (RAG, LLM, motor).
- **Retomada de rascunho:** `?draft=<uuid>` reabre estimativas em `clarifying`/`generating` da própria organização; ids de outra organização ou inexistentes são ignorados.
- Editar o briefing descarta o rascunho (`DELETE`) e volta à fase inicial; erros mostram alerta com opção de tentar novamente.
- O chat usa `fetch` direto nas rotas de estimativas e, ao concluir a geração, leva ao painel de revisão da estimativa.
- Avisos de LGPD/free tier e de modo demonstração ficam visíveis no painel lateral.

## Painel de revisão, gráficos e PDF

- **Dashboard:** lista as estimativas da organização com status, cliente, preço, horas e prazo; cards de total, ticket médio e horas ajustadas; atalho para nova estimativa e exclusão por linha.
- **`/estimates/:id`** (`src/components/estimate/estimate-workspace.tsx`): KPIs de preço/faixa/cronograma, resumo, abas de premissas, exclusões, riscos e fontes citadas, e gráficos Recharts de composição de custos e horas por papel/entregável.
- **Edição com recálculo ao vivo:** título, cliente, entregáveis (horas por papel e complexidade) e pessoas por papel recalculam no cliente com o mesmo motor determinístico; `PATCH /api/estimates/:id` salva e recalcula **no servidor**, com aviso de alterações não salvas e validações do motor na tela.
- **Finalização:** muda o status para `final` (`finalizedAt`); a página de rascunho em `clarifying`/`generating` redireciona de volta ao chat.
- **PDF na hora:** `GET /api/estimates/:id/pdf` renderiza com `@react-pdf/renderer` (Node, fontes Helvetica embutidas) respeitando a cor da marca — capa, resumo, preço/faixa, composição, cronograma, premissas, exclusões, riscos, fontes, numeração de páginas e aviso de não vinculante. Retorna 409 se a estimativa não foi gerada e 404 para outra organização.
- **Isolamento:** páginas e rotas usam `id + orgId` da sessão; ids inválidos/de outra organização caem na página 404 global.

## Roadmap de PRs

1. Base do Next.js + tooling ✅
2. Motor determinístico de precificação + testes ✅
3. Schema multi-tenant, migração e seed da demo ✅
4. Autenticação, sessão, onboarding e dashboard inicial ✅
5. Configurações e rate card ✅
6. LLM com saída estruturada (clarify + decompose) ✅
7. Base de conhecimento com pgvector (RAG) ✅
8. Servidor MCP com as ferramentas de domínio ✅
9. Orquestrador e APIs de estimativas ✅
10. Chat de nova estimativa ✅
11. Painel de revisão, gráficos e PDF ✅
12. README completo, Docker, CI e deploy
