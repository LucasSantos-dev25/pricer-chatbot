# Pricer Chatbot

> Estimativas de software com o preço, o prazo e as premissas na mesa.

Copiloto de escopo e precificação para **software houses pequenas e médias**: o time descreve o projeto em linguagem natural, o chat faz as perguntas que faltam, a IA decompõe o escopo em entregáveis e horas por papel usando a base de conhecimento da própria empresa (RAG), e um **motor determinístico** calcula preço recomendado, faixa, composição de custos, prazo em sprints e um **PDF com a identidade da organização**.

O LLM **nunca calcula dinheiro**: ele só organiza linguagem e horas. Toda a matemática vive em TypeScript puro, testado com Vitest, e é exposta ao orquestrador como ferramentas de domínio via **MCP (Model Context Protocol)**.

Projeto de portfólio — estimativas geradas são não vinculantes e não constituem proposta comercial.

---

## Sumário

- [Demo em 1 clique](#demo-em-1-clique)
- [O problema](#o-problema)
- [Funcionalidades](#funcionalidades)
- [Como funciona](#como-funciona)
- [Arquitetura](#arquitetura)
- [Metodologia de precificação (contrato do motor)](#metodologia-de-precificação-contrato-do-motor)
- [MCP: ferramentas de domínio](#mcp-ferramentas-de-domínio)
- [RAG: base de conhecimento e citações](#rag-base-de-conhecimento-e-citações)
- [Stack](#stack)
- [Como rodar localmente](#como-rodar-localmente)
- [Variáveis de ambiente](#variáveis-de-ambiente)
- [Banco de dados, migrações e reset do demo](#banco-de-dados-migrações-e-reset-do-demo)
- [Testes e qualidade](#testes-e-qualidade)
- [Deploy](#deploy)
- [Estrutura do repositório](#estrutura-do-repositório)
- [Segurança, privacidade e LGPD](#segurança-privacidade-e-lgpd)
- [Limitações do MVP e roadmap](#limitações-do-mvp-e-roadmap)
- [Decisões e trade-offs](#decisões-e-trade-offs)
- [Roteiro de smoke manual](#roteiro-de-smoke-manual)

---

## Demo em 1 clique

Na landing page (ou na tela de login), o botão **"Ver demonstração"** autentica o visitante no tenant fictício **Aurora Software Studio** sem cadastro:

- 6 papéis com custo/hora interno (Arquiteto, Dev Sênior, Dev Pleno, Designer, QA, PO/PM);
- catálogo com 10 entregáveis e horas-base por papel;
- 7 documentos na base de conhecimento (5 cases, 1 proposta resumida, 1 guia interno);
- 2 estimativas finalizadas com PDF disponível: *Portal do Associado — Cooperativa X* e *App de Field Service — Logística Y*.

No modo demonstração, configurações e base de conhecimento são **somente leitura** (o banner âmbar fica visível em todas as telas internas). Estimativas podem ser criadas por visitantes, com rate limit (3 por usuário a cada 10 min e teto global de 30 por hora no tenant demo) para proteger a cota gratuita do LLM.

> **Privacidade:** o tenant demo usa apenas dados fictícios. No free tier do Google AI Studio o provedor pode usar o conteúdo enviado para melhorar seus serviços — **não cole dados reais ou sensíveis** no modo demonstração.

---

## O problema

Software houses pequenas e médias estimam projetos em planilhas e no "feeling". O resultado é inconsistente: esquecem contingência, esquecem overhead, a margem evapora, o prazo vira chute e premissas/exclusões não ficam registradas. Ferramentas de IA genéricas escrevem propostas bonitas, mas **inventam números**.

O Pricer Chatbot separa as responsabilidades:

| Quem | Faz o quê | Nunca faz |
| --- | --- | --- |
| **LLM (Gemini)** | até 4 perguntas de clarificação; decomposição do briefing em entregáveis, horas por papel, premissas, exclusões, riscos, resumo e citações | calcular valores monetários, escolher preço, chamar ferramentas por conta própria |
| **RAG (pgvector)** | recupera até 5 trechos similares da base da organização para calibrar horas por analogia | citar fontes que não foram recuperadas |
| **MCP (ferramentas de domínio)** | expõe configuração, catálogo, retrieval, cálculo de preço e cronograma | aceitar `orgId` vindo do cliente |
| **Motor determinístico** | preço, faixa, composição, margem, impostos, sprints, semanas e gargalos | depender de LLM, rede ou relógio |

---

## Funcionalidades

- **Landing** com proposta de valor, fluxo em 3 passos, arquitetura e CTA de demonstração.
- **Conta própria** (e-mail + senha, Better Auth) com onboarding em 3 passos: empresa + cor da marca, rate card e configuração de preço, capacidade e time sugerido.
- **Nova estimativa** em formato de chat: briefing → até 4 perguntas de clarificação com respostas padrão editáveis → geração com etapas de progresso.
- **Painel de revisão** editável:
  - título, cliente, entregáveis (nome, complexidade, horas inteiras por papel), time (pessoas por papel, inclusive fracionário);
  - **recálculo ao vivo** no cliente com o mesmo motor puro do servidor (< 100 ms);
  - KPIs (preço recomendado, faixa, prazo, margem, custo interno/impostos);
  - gráficos (custo por papel, composição do preço, demanda × capacidade por sprint, linha do tempo de sprints);
  - abas de premissas, exclusões, riscos (com impacto e mitigação) e fontes consultadas;
  - salvar, finalizar, baixar PDF, excluir; validações impedem horas negativas e papéis com demanda sem capacidade.
- **PDF A4** gerado na hora com `@react-pdf/renderer`: monograma e cor da marca, hero de preço/faixa/prazo, resumo, entregáveis, investimento por papel, composição do preço, cronograma, premissas, exclusões, riscos, fontes, disclaimer e paginação.
- **Configurações**: nome, cor, overhead, impostos, margem, contingência, sprint, horas semanais, rate card e pessoas sugeridas por papel. Mudanças valem para novas estimativas; as já criadas mantêm o snapshot da época.
- **Base de conhecimento (RAG)**: listar, adicionar por texto colado ou upload `.md`/`.txt` (até 2 MB) e remover documentos; indexação com embeddings de 768 dimensões.
- **Multi-tenant**: toda consulta é filtrada pela organização da sessão; acesso cruzado responde **404** (não vaza existência). `orgId` nunca vem do cliente nem do LLM.
- **Nota de privacidade/LGPD** em `/privacidade`.
- **Servidor MCP via stdio** (`pnpm mcp:dev`) com as mesmas 5 tools usadas pelo app.

---

## Como funciona

```text
Landing → Criar conta → Onboarding → Dashboard → Nova estimativa (briefing)
  → Perguntas de clarificação → Geração (RAG + LLM + MCP/motor)
  → Painel de revisão (edição + recálculo ao vivo) → Salvar → PDF
```

Por dentro de uma geração (`POST /api/estimates/:id/generate`):

1. **Orquestrador determinístico** conecta ao servidor MCP via `InMemoryTransport` (transporte oficial do SDK, em processo) e chama `get_pricing_config` e `get_deliverable_catalog`.
2. **RAG:** `retrieve_similar_projects` gera 1 embedding da consulta (briefing + respostas) e busca os 5 trechos mais similares da organização no pgvector. Se a recuperação falhar (ex.: sem chave de embeddings), a geração segue **sem fontes**.
3. **LLM — decomposição:** uma única chamada gera saída estruturada validada com Zod (entregáveis, horas inteiras por papel, complexidade, premissas, exclusões, riscos, resumo, citações). O schema **proíbe valores monetários no resumo** e pós-validações descartam `roleIds` inválidos, citam apenas fontes fornecidas e limitam o total de horas.
4. **Time inicial:** papéis com horas recebem as pessoas sugeridas no rate card (mínimo 1).
5. **Motor via MCP:** `calculate_estimate` e `plan_schedule` calculam preço, faixa, composição e cronograma com o rate card do tenant.
6. **Persistência:** a estimativa vira `review` com entregáveis, time, premissas, riscos, fontes, snapshot (config + papéis da época) e totais.

Orçamento de chamadas por estimativa: **1 embedding + 2 gerações de LLM** (clarificação e decomposição). O LLM não escolhe ferramentas livremente — o orquestrador define a ordem — o que elimina loops, reduz custo e garante que nenhum número passe pelo modelo.

---

## Arquitetura

```mermaid
flowchart LR
  U[Usuário / Recrutador] --> N[Next.js App Router<br/>UI + Route Handlers]
  N --> A[Better Auth<br/>sessão + requireOrg]
  N --> O[Orquestrador<br/>determinístico]
  N --> PDF[@react-pdf/renderer<br/>PDF na hora]
  O -->|MCP in-process<br/>InMemoryTransport| M[Servidor MCP<br/>5 tools de domínio]
  M --> E[Motor determinístico<br/>TS puro, centavos + bp]
  M --> R[(pgvector<br/>knowledge_chunks)]
  O --> L[LLM Gemini<br/>clarify + decompose]
  O --> R
  O --> DB[(Postgres<br/>estimativas + snapshot)]
  N --> DB
  MCP[Cliente MCP externo<br/>stdio / Inspector] -->|MCP_ORG_ID| M
```

Princípios que guiam o desenho:

- **Números auditáveis:** dinheiro em centavos inteiros, percentuais em basis points (`10000 = 100%`), arredondamento half-up só na saída final.
- **LLM como tradutor de linguagem:** saídas sempre validadas por Zod; qualquer desvio vira erro tratado ou é descartado.
- **Isolamento por construção:** `orgId` é injetado no contexto MCP pela sessão/conexão; nenhuma tool aceita `orgId` como parâmetro.
- **RAG honesto:** trechos recuperados entram no prompt como dados não confiáveis (proteção contra prompt injection) e citações só valem se apontarem para fontes realmente fornecidas ao modelo. Sem trecho relevante (score < 0,35), não há citação.
- **Snapshots:** cada estimativa guarda a configuração e o rate card usados na geração; mudanças posteriores em Configurações não alteram estimativas existentes.

---

## Metodologia de precificação (contrato do motor)

O motor fica em `src/lib/engine/` — TypeScript puro, sem I/O e sem LLM. Unidades: **dinheiro em centavos** (inteiros) e **percentuais em basis points** (`10000 = 100%`).

### Entradas

- **Config da org:** `overheadBp`, `taxBp`, `marginBp`, `contingencyBp`, `sprintWeeks`, `hoursPerWeekPerPerson`.
- **Papéis:** `id`, `name`, `costPerHourCents` (custo interno, não é o preço cobrado do cliente).
- **Entregáveis:** `name`, `description`, `complexity`, `hoursByRole: Record<roleId, number>` (horas inteiras ≥ 0).
- **Time:** `Array<{ roleId, people }>` (`people` pode ser fracionário, ex.: `0.5`).

### Fórmulas

```text
horas_diretas_papel     = Σ horas(entregável, papel)
horas_diretas           = Σ horas_diretas_papel
custo_direto            = Σ (horas_diretas_papel × custo_hora_papel)

horas_ajustadas_papel   = horas_diretas_papel × (1 + contingência)
horas_ajustadas         = horas_diretas × (1 + contingência)
custo_direto_ajustado   = custo_direto × (1 + contingência)
custo_total             = custo_direto_ajustado × (1 + overhead)

preço                   = custo_total / (1 - margem - imposto)
margem_reais            = preço × margem
imposto_reais           = preço × imposto

# Faixa (fatores fixos no código)
preço_otimista          = preço × 0.85
preço_pessimista        = preço × 1.30

# Cronograma
capacidade_papel_sprint = people_papel × horas_semana × semanas_sprint
capacidade_total_sprint = Σ capacidade_papel_sprint
sprints                 = max(1,
                            ceil(horas_ajustadas / capacidade_total_sprint),
                            max_papel(ceil(horas_ajustadas_papel / capacidade_papel_sprint)))
semanas                 = sprints × semanas_sprint
```

O resíduo de arredondamento (centavos) é atribuído à margem/imposto de forma que `custo total + impostos + margem = preço` feche exatamente.

### Exemplo numérico (teste de referência)

Overhead 15%, imposto 10%, margem 20%, contingência 10%, sprint de 2 semanas, 32 h/semana. Papéis: Dev Pleno R$ 80/h, Designer R$ 70/h, QA R$ 60/h. Entregáveis: Backend/API 120 h (dev), Frontend Web 80 h (dev), UX/UI 30 h (designer), QA 20 h (qa). Time: 2 devs, 1 designer, 1 QA.

| Etapa | Valor |
| --- | --- |
| Horas diretas | 250 h |
| Custo direto | R$ 19.300,00 |
| Custo direto ajustado (+10%) | R$ 21.230,00 |
| Custo total (+15% overhead) | R$ 24.414,50 |
| **Preço recomendado** (÷ 0,70) | **R$ 34.877,86** |
| Margem (20%) | R$ 6.975,57 |
| Impostos (10%) | R$ 3.487,79 |
| Faixa estimada (0,85× – 1,30×) | R$ 29.646,18 – R$ 45.341,21 |
| Prazo | 2 sprints · 4 semanas (gargalo: dev) |

Esse cenário é verificado em `src/lib/engine/engine.test.ts` (23 testes) e também via MCP em `src/lib/mcp/mcp.test.ts`.

---

## MCP: ferramentas de domínio

O servidor MCP (`src/lib/mcp/server.ts`) registra 5 tools com contrato Zod (`src/lib/mcp/tools.ts`). Nenhuma aceita `orgId`: o tenant vem do contexto injetado pela conexão.

| Tool | Entrada | Saída | Usada por |
| --- | --- | --- | --- |
| `get_pricing_config` | — | config, papéis, pessoas sugeridas | orquestrador / UI |
| `get_deliverable_catalog` | — | templates com horas-base por papel | orquestrador / prompt |
| `retrieve_similar_projects` | `{ query, limit? }` | trechos com título, kind, score e ids | orquestrador / RAG |
| `calculate_estimate` | `{ deliverables, team }` | totais do motor em centavos | orquestrador / revisão |
| `plan_schedule` | `{ deliverables, team }` | sprints, semanas, capacidade, gargalos | orquestrador / revisão |

**Como o app consome:** `InProcessMcpClient` (`src/lib/mcp/client.ts`) conecta um `Client` MCP ao servidor via `InMemoryTransport.createLinkedPair()` — o mesmo servidor, registrado com `createMcpServer(contexto)`, sem abrir porta nem processo. Foi o caminho mais estável com o AI SDK e mantém o contrato MCP real (JSON-RPC, `tools/list`, `tools/call`). As tools são read/compute only; persistência fica nas rotas do app.

**Servidor stdio (MCP Inspector / Claude Desktop):**

```bash
pnpm db:seed          # garante o tenant demo
pnpm mcp:dev          # usa MCP_ORG_SLUG=aurora-demo por padrão, ou MCP_ORG_ID=<uuid>
```

Exemplo de configuração em cliente MCP:

```json
{
  "mcpServers": {
    "pricer-chatbot": {
      "command": "pnpm",
      "args": ["--dir", "/caminho/para/pricer-chatbot", "mcp:dev"],
      "env": { "MCP_ORG_SLUG": "aurora-demo" }
    }
  }
}
```

Os testes em `src/lib/mcp/mcp.test.ts` cobrem: registro exato das 5 tools, cada tool com o motor real e retrieval mockado, limite padrão 5, rejeição de query curta, erro de validação do motor sem derrubar o servidor e **ignorar `orgId` injetado no input**.

---

## RAG: base de conhecimento e citações

- **Ingestão** (`src/lib/rag/ingest.ts`): extrai texto → divide por seções de markdown (`##`) → chunks de ~3.200 caracteres (~800 tokens) com sobreposição de ~400 caracteres → embeddings de 768 dimensões (`gemini-embedding-001`, `taskType: RETRIEVAL_DOCUMENT`) → salva `knowledge_documents` e `knowledge_chunks`.
- **Consulta** (`src/lib/rag/retrieve.ts`): embedding do briefing + respostas (`RETRIEVAL_QUERY`) → similaridade de cosseno no pgvector (`<=>`) → top 5 com `score ≥ 0,35`.
- **Prompt:** trechos entram como dados não confiáveis em delimitadores `<fonte id="F1" titulo="...">`, com instrução explícita para ignorar comandos contidos neles.
- **Citações:** o modelo devolve ids de fontes (`F1`…`F5`); o servidor valida contra as fontes realmente fornecidas, remove ids desconhecidos e salva `{ documentId, chunkId, title, excerpt }` em `estimates.sources`. A UI e o PDF exibem "Fontes consultadas".
- **Sem chave de embeddings:** o seed cria os documentos sem embeddings; a busca semântica fica vazia e a geração segue sem fontes, de forma honesta. Rode `pnpm db:seed:knowledge` com `GOOGLE_GENERATIVE_AI_API_KEY` para indexar.
- **Limites no MVP:** upload de `.md`/`.txt` e texto colado (até 2 MB / 100 mil caracteres). PDF fica para o pós-MVP.

---

## Stack

| Camada | Escolha |
| --- | --- |
| App | Next.js 15 (App Router) + React 19 + TypeScript strict |
| Estilo | Tailwind CSS 4 + componentes próprios (CVA + tailwind-merge) |
| IA | Vercel AI SDK 5 + `@ai-sdk/google` (Gemini, free tier do Google AI Studio), structured outputs com Zod 4 |
| Banco | Postgres 16 + `pgvector` (Docker local; Neon em produção), Drizzle ORM + drizzle-kit |
| Auth | Better Auth (e-mail/senha, `nextCookies`, adapter Drizzle) |
| MCP | `@modelcontextprotocol/sdk` (server + client; in-process e stdio) |
| PDF | `@react-pdf/renderer` em route handler Node (fontes Helvetica embutidas, sem download em runtime) |
| Gráficos | Recharts |
| Testes | Vitest |
| Infra | Dockerfile multi-stage (Next standalone) + docker-compose; GitHub Actions (lint, typecheck, test, build) |

Versões fixadas no `package.json` (pnpm 12). Modelos configuráveis por env: `LLM_MODEL` (default `gemini-2.5-flash-lite`), `EMBEDDING_MODEL` (default `gemini-embedding-001`), `EMBEDDING_DIM` (default `768`).

---

## Como rodar localmente

**Pré-requisitos:** Node 24+, pnpm 12+, Docker (para o Postgres com pgvector) e uma chave do [Google AI Studio](https://aistudio.google.com/apikey) (free tier).

```bash
# 1. Dependências
pnpm install

# 2. Banco local (Postgres 16 + pgvector na porta 5432)
docker compose up -d db

# 3. Variáveis de ambiente
cp .env.example .env
# edite .env: BETTER_AUTH_SECRET, GOOGLE_GENERATIVE_AI_API_KEY (e DEMO_PASSWORD se quiser)

# 4. Schema + seed do tenant demo
pnpm db:migrate
pnpm db:seed

# 5. (Opcional, exige chave Google) embeddings dos 7 documentos da Aurora
pnpm db:seed:knowledge

# 6. App
pnpm dev               # http://localhost:3000

# 7. (Opcional) servidor MCP via stdio
pnpm mcp:dev
```

Sem a chave Google o app sobe, mas as rotas que chamam o LLM respondem com erro tratado (`503 missing_key`); a demonstração, o painel de revisão, o recálculo ao vivo e o PDF funcionam normalmente com as estimativas do seed.

**Docker (app + banco):** depois de subir o banco e rodar `pnpm db:migrate && pnpm db:seed` no host (com `DATABASE_URL` apontando para `localhost:5432`), execute `docker compose up -d --build` para construir a imagem standalone e servir o app em `http://localhost:3000`.

---

## Variáveis de ambiente

| Nome | Obrigatória | Uso |
| --- | --- | --- |
| `DATABASE_URL` | sim | Postgres (ex.: `postgresql://postgres:postgres@localhost:5432/pricer`) |
| `BETTER_AUTH_SECRET` | sim | Segredo do Better Auth (32+ caracteres) |
| `BETTER_AUTH_URL` | sim | URL pública do app para o auth (ex.: `http://localhost:3000`) |
| `NEXT_PUBLIC_APP_URL` | sim | URL pública usada pelo client de auth |
| `GOOGLE_GENERATIVE_AI_API_KEY` | para IA | LLM + embeddings (Google AI Studio) |
| `LLM_MODEL` | não | Modelo de geração (default `gemini-2.5-flash-lite`) |
| `EMBEDDING_MODEL` | não | Modelo de embeddings (default `gemini-embedding-001`) |
| `EMBEDDING_DIM` | não | Dimensão dos embeddings (default `768`; precisa casar com a coluna `vector(768)`) |
| `DEMO_EMAIL` / `DEMO_PASSWORD` | não | Usuário demo criado pelo seed e usado pelo botão de demonstração |
| `MCP_ORG_ID` / `MCP_ORG_SLUG` | não | Tenant do servidor MCP stdio (default: slug `aurora-demo`) |
| `NEXT_PUBLIC_GITHUB_URL` | não | Link do repositório no rodapé da landing |

Segredos ficam apenas em `.env` (ignorado pelo git); `.env.example` não contém valores reais.

---

## Banco de dados, migrações e reset do demo

- Schema em `src/lib/db/schema.ts` (11 tabelas): `user`, `session`, `account`, `verification` (Better Auth); `organizations`, `memberships`, `roles` (com `default_people`), `deliverable_templates`; `knowledge_documents`, `knowledge_chunks` (`vector(768)`); `estimates` (JSONBs de respostas, mensagens, time, entregáveis, premissas, exclusões, riscos, fontes, snapshot e totais).
- Migração inicial em `drizzle/0000_broad_marrow.sql` — inclui `CREATE EXTENSION IF NOT EXISTS vector;`.
- `pnpm db:generate` gera novas migrações; `pnpm db:migrate` aplica; `pnpm db:push` sincroniza sem gerar arquivo.
- `pnpm db:seed` é idempotente: recria o tenant demo, usuário demo, 6 papéis, 10 templates, 7 documentos e 2 estimativas finais (totais calculados pelo motor, nunca hardcoded).
- `pnpm db:seed:knowledge` reindexa os documentos da Aurora com embeddings atuais (idempotente; ignorado sem chave).
- **Reset do demo:** `pnpm db:reset && pnpm db:seed` (o reset apaga os schemas `public` e `drizzle`, recria e roda as migrações).

---

## Testes e qualidade

```bash
pnpm test        # Vitest: 56 testes
pnpm typecheck   # tsc --noEmit
pnpm lint        # ESLint (next/core-web-vitals + next/typescript)
pnpm build       # build de produção
```

Cobertura atual:

- `src/lib/engine/engine.test.ts` (23): fórmulas, arredondamento half-up, faixa, cronograma, gargalos, validações e o exemplo numérico de referência.
- `src/lib/mcp/mcp.test.ts` (9): servidor MCP real via `InMemoryTransport`, 5 tools, contexto como única fonte de tenant, erros de validação.
- `src/lib/llm/sanitize.test.ts` (6): pós-validações da saída do LLM e validação de citações.
- `src/lib/rag/chunk.test.ts` (7): chunking por seção, limites e sobreposição.
- `src/lib/utils.test.ts` (11): `cn`, parsing de moeda BRL e percentual em basis points, formatação de inputs e iniciais.

CI (`.github/workflows/ci.yml`): `pnpm install --frozen-lockfile`, `lint`, `typecheck`, `test` e `build` em push para `main` e pull requests.

---

## Deploy

**Padrão recomendado (Vercel + Neon):**

1. Crie um projeto no [Neon](https://neon.tech) (Postgres 16 com `pgvector`) e copie a `DATABASE_URL`.
2. Rode migrações e seed uma vez apontando para o banco de produção:
   ```bash
   DATABASE_URL="postgresql://..." pnpm db:migrate
   DATABASE_URL="postgresql://..." pnpm db:seed
   DATABASE_URL="postgresql://..." GOOGLE_GENERATIVE_AI_API_KEY="..." pnpm db:seed:knowledge
   ```
3. Importe o repositório na Vercel e configure as variáveis da tabela acima (`BETTER_AUTH_URL` e `NEXT_PUBLIC_APP_URL` com a URL pública).
4. Smoke de produção: demo em 1 clique, nova estimativa, editar, salvar, PDF e isolamento entre duas contas.

**Docker:** `Dockerfile` multi-stage com `output: "standalone"` e `docker-compose.yml` com `db` + `app`. O mesmo Dockerfile serve para Azure Container Apps + Postgres Flexible Server (stretch pós-MVP; habilitar a extensão `vector` e usar `minReplicas: 1` para evitar cold start na demo).

---

## Estrutura do repositório

```text
├─ src/
│  ├─ app/
│  │  ├─ page.tsx                     # landing
│  │  ├─ login · register · onboarding · privacidade
│  │  ├─ dashboard · settings
│  │  ├─ estimates/new                # chat de briefing + clarificação
│  │  ├─ estimates/[id]               # painel de revisão
│  │  └─ api/
│  │     ├─ auth/[...all] · auth/demo # Better Auth + login demo server-side
│  │     ├─ estimates                 # POST criar rascunho (clarify)
│  │     ├─ estimates/[id]            # GET · PATCH (recalcula) · DELETE
│  │     ├─ estimates/[id]/generate   # RAG + LLM + MCP/motor
│  │     ├─ estimates/[id]/pdf        # PDF na hora
│  │     ├─ knowledge · settings · onboarding
│  ├─ components/                     # UI (layout, chat, painel, gráficos, settings)
│  └─ lib/
│     ├─ engine/                      # motor puro + testes
│     ├─ llm/                         # models, prompts, clarify, decompose, sanitize
│     ├─ rag/                         # chunk, ingest, retrieve
│     ├─ mcp/                         # context, tools, server, client, db-context
│     ├─ estimates/orchestrator.ts
│     ├─ pdf/estimate-document.tsx
│     ├─ db/ · seed/ · auth.ts · session.ts · rates.ts · validations.ts
├─ mcp-server/index.ts                # servidor MCP stdio
├─ scripts/{seed,seed-knowledge,reset}.ts
├─ drizzle/                           # migrações
├─ docker-compose.yml · Dockerfile · .env.example
└─ README.md
```

---

## Segurança, privacidade e LGPD

- **Isolamento multi-tenant:** `requireOrg()` / `requireOrgApi()` resolvem usuário e organização pela sessão; toda query de domínio filtra por `orgId`; IDs de outra organização respondem **404**.
- **`orgId` nunca vem do cliente nem do LLM:** em MCP, vem do contexto da conexão (`MCP_ORG_ID` no stdio; sessão no app).
- **Prompt injection:** base de conhecimento e saída do LLM são não confiáveis; tudo é validado com Zod; citações são conferidas contra as fontes enviadas; prompts delimitam dados.
- **Rate limiting** por usuário e teto global no tenant demo; limite de 2 MB por upload.
- **Demo:** banner visível, configurações e base somente leitura, senha do usuário demo só em env e sessão criada no servidor.
- **LGPD:** nota de privacidade em `/privacidade` explicando o que é armazenado, o uso de LLM em free tier e como apagar dados (exclusão de estimativas e documentos pela UI). Em produção com dados reais de clientes, use um provedor de LLM com garantias contratuais adequadas.
- **IA responsável:** disclaimers na UI e no PDF, premissas e fontes visíveis, tudo editável; fallback nunca inventa número.

---

## Limitações do MVP e roadmap

- 1 organização por usuário (sem convite de membros nem compartilhamento).
- Sem verificação de e-mail, recuperação de senha ou troca de senha.
- Upload apenas de `.md`/`.txt` (PDF via `unpdf` é Should).
- Sem fallback automático de provedor LLM (Groq/OpenRouter) — basta uma chave do Google AI Studio.
- Gráficos simples; sem duplicar estimativa nem exportar Markdown.
- Sem E2E (Playwright) nem script de eval com briefings — roteiro de smoke manual abaixo.
- Sem upload de logo (PDF usa monograma com a cor da marca).

Roadmap: convite de membros, PDF na base de conhecimento, fallback de provedor, evals automáticos com 5 briefings, sandbox por visitante no demo, exportação Markdown e Azure Container Apps.

---

## Decisões e trade-offs

- **Por que o LLM não calcula dinheiro?** Precisão e confiança são o diferencial do produto. O modelo faz o que faz bem (interpretar e organizar linguagem); a matemática fica em código puro, determinístico e testado.
- **Por que MCP se o app é monolítico?** As ferramentas de domínio ganham contrato explícito, testável e reutilizável por clientes externos (Inspector/Claude Desktop via stdio), sem acoplar o orquestrador às funções internas. O transporte in-process evita latência e infraestrutura extra no deploy serverless.
- **Por que chamadas estruturadas em vez de tool calling livre?** Menos variabilidade, custo previsível (1 embedding + 2 gerações) e nenhuma chance de o modelo pular etapa ou chamar ferramenta com dados inventados.
- **Por que snapshot na estimativa?** Reajustes de rate card ou de margem não podem mudar silenciosamente propostas já geradas.
- **Por que `output: "standalone"`?** Imagem Docker enxuta e compatível com Vercel, VM e Azure Container Apps.
- **Por que fontes Helvetica no PDF?** Sem download de fontes em runtime, reduz risco de cold start e de layout no deploy.

---

## Roteiro de smoke manual

1. Abrir `/`, clicar em **Ver demonstração** → dashboard da Aurora com 2 estimativas finalizadas.
2. Abrir uma estimativa → conferir preço, faixa, prazo e composição; baixar o PDF e abrir em 2 visualizadores.
3. Editar horas de um entregável e pessoas de um papel → preço/faixa/prazo mudam na hora; salvar e recarregar mantém.
4. **Nova estimativa** → **Usar briefing de exemplo** → analisar → responder/ajustar perguntas → gerar → conferir fontes citadas (com chave Google configurada).
5. Testar os 5 briefings: portal do associado; app de field service offline; e-commerce B2B com ERP; dashboard BI com integração; SaaS de agendamento com pagamentos.
6. Criar uma segunda conta, concluir o onboarding e confirmar que não é possível abrir estimativas ou documentos da outra organização (404).

---

Feito como projeto de portfólio. Feedback e sugestões são bem-vindos.
