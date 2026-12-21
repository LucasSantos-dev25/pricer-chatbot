# Pricer Chatbot

Copiloto de escopo e precificação para software houses pequenas e médias: o time descreve o projeto em linguagem natural, a IA faz as perguntas que faltam e um **motor determinístico** calcula preço, faixa, cronograma e composição de custos. O LLM **nunca calcula dinheiro**.

> Projeto de portfólio em construção, evoluindo em PRs pequenos. Estimativas geradas são não vinculantes.

## Stack

- Next.js 15 (App Router) + React 19 + TypeScript strict
- Tailwind CSS 4
- Postgres 16 + pgvector + Drizzle ORM
- Vitest para testes
- (próximas etapas) Better Auth, Gemini via AI SDK, MCP, `@react-pdf/renderer`

## Como rodar

```bash
pnpm install
cp .env.example .env

# Banco local com pgvector
docker compose up -d db

# Schema + seed da organização demo (Aurora Software Studio)
pnpm db:migrate
pnpm db:seed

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

## Roadmap de PRs

1. Base do Next.js + tooling ✅
2. Motor determinístico de precificação + testes ✅
3. Schema multi-tenant, migração e seed da demo ✅
4. Autenticação, sessão e isolamento por organização
5. Onboarding, rate card e configurações
6. LLM com saída estruturada (clarify + decompose)
7. Base de conhecimento com pgvector (RAG)
8. Servidor MCP com as ferramentas de domínio
9. Orquestrador e APIs de estimativas
10. Chat de nova estimativa
11. Painel de revisão, gráficos e PDF
12. README completo, Docker, CI e deploy
