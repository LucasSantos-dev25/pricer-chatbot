# Pricer Chatbot

Copiloto de escopo e precificação para software houses pequenas e médias: o time descreve o projeto em linguagem natural, a IA faz as perguntas que faltam e um **motor determinístico** calcula preço, faixa, cronograma e composição de custos. O LLM **nunca calcula dinheiro**.

> Projeto de portfólio em construção, evoluindo em PRs pequenos. Estimativas geradas são não vinculantes.

## Stack

- Next.js 15 (App Router) + React 19 + TypeScript strict
- Tailwind CSS 4
- Vitest para testes
- (próximas etapas) Postgres + pgvector, Drizzle, Better Auth, Gemini via AI SDK, MCP, `@react-pdf/renderer`

## Como rodar

```bash
pnpm install
pnpm dev        # http://localhost:3000
```

Verificações:

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

## Roadmap de PRs

1. Base do Next.js + tooling (este PR)
2. Motor determinístico de precificação + testes
3. Schema multi-tenant, migração e seed da demo
4. Autenticação, sessão e isolamento por organização
5. Onboarding, rate card e configurações
6. LLM com saída estruturada (clarify + decompose)
7. Base de conhecimento com pgvector (RAG)
8. Servidor MCP com as ferramentas de domínio
9. Orquestrador e APIs de estimativas
10. Chat de nova estimativa
11. Painel de revisão, gráficos e PDF
12. README completo, Docker, CI e deploy
