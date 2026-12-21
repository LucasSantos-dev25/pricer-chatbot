import type { Complexity, PricingConfig } from "../engine/types";
import type { KnowledgeKind } from "../db/schema";

export const AURORA_DEMO_SLUG = "aurora-demo";
export const AURORA_DEMO_NAME = "Aurora Software Studio";
export const AURORA_BRAND_COLOR = "#4F46E5";

export const DEFAULT_PRICING_CONFIG: PricingConfig = {
  overheadBp: 1_500,
  taxBp: 1_000,
  marginBp: 2_000,
  contingencyBp: 1_000,
  sprintWeeks: 2,
  hoursPerWeekPerPerson: 32,
};

export interface RoleSeed {
  key: string;
  name: string;
  costPerHourCents: number;
  defaultPeople: number;
}

/** Papéis padrão criados no onboarding e no tenant demo. */
export const DEFAULT_ROLE_SEEDS: RoleSeed[] = [
  { key: "arquiteto", name: "Arquiteto", costPerHourCents: 13_000, defaultPeople: 0.5 },
  { key: "dev-senior", name: "Dev Sênior", costPerHourCents: 9_500, defaultPeople: 1 },
  { key: "dev-pleno", name: "Dev Pleno", costPerHourCents: 7_000, defaultPeople: 2 },
  { key: "designer", name: "Designer", costPerHourCents: 6_500, defaultPeople: 1 },
  { key: "qa", name: "QA", costPerHourCents: 5_500, defaultPeople: 1 },
  { key: "po", name: "PO/PM", costPerHourCents: 8_000, defaultPeople: 0.5 },
];

export interface DeliverableTemplateSeed {
  name: string;
  description: string;
  hoursByRoleKey: Record<string, number>;
}

/** Catálogo de entregáveis com horas-base para um projeto de complexidade média. */
export const DEFAULT_DELIVERABLE_TEMPLATES: DeliverableTemplateSeed[] = [
  {
    name: "Descoberta & Requisitos",
    description:
      "Workshops de descoberta, levantamento de requisitos funcionais e não funcionais, definição de escopo, premissas, exclusões e critérios de aceite macro.",
    hoursByRoleKey: { arquiteto: 16, po: 24, "dev-senior": 8 },
  },
  {
    name: "UX Research",
    description:
      "Entrevistas com usuários, mapa de jornada, arquitetura da informação e wireframes de baixa fidelidade para os fluxos principais.",
    hoursByRoleKey: { designer: 20, po: 8 },
  },
  {
    name: "UI Design",
    description:
      "Design visual das telas principais e secundárias, protótipo navegável e especificações de handoff para desenvolvimento.",
    hoursByRoleKey: { designer: 48, po: 4 },
  },
  {
    name: "Design System",
    description:
      "Componentes reutilizáveis, tokens de cor/tipografia/espaçamento e documentação mínima para consistência entre telas.",
    hoursByRoleKey: { designer: 32, "dev-pleno": 16 },
  },
  {
    name: "Backend/API",
    description:
      "Modelagem de dados, regras de negócio, autenticação/autorização, APIs REST ou GraphQL, validações e testes automatizados de backend.",
    hoursByRoleKey: { arquiteto: 8, "dev-senior": 40, "dev-pleno": 80, qa: 16 },
  },
  {
    name: "Frontend Web",
    description:
      "Implementação das telas responsivas, estados de loading/erro/vazio, acessibilidade básica, integração com APIs e testes de componentes.",
    hoursByRoleKey: { designer: 8, "dev-pleno": 80, qa: 16 },
  },
  {
    name: "App Mobile",
    description:
      "Aplicativo mobile híbrido ou nativo com telas, navegação, armazenamento local, sincronização e publicação nas lojas.",
    hoursByRoleKey: { designer: 8, "dev-senior": 24, "dev-pleno": 96, qa: 20 },
  },
  {
    name: "Integrações",
    description:
      "Integração com sistemas externos ou legados: mapeamento de contrato, camada de adaptação, tratamento de erros, retentativas e monitoramento.",
    hoursByRoleKey: { arquiteto: 8, "dev-senior": 32, "dev-pleno": 24 },
  },
  {
    name: "QA & Testes",
    description:
      "Plano de testes, casos de teste, testes exploratórios, regressão, validação de critérios de aceite e apoio ao UAT.",
    hoursByRoleKey: { po: 4, qa: 40 },
  },
  {
    name: "DevOps, Deploy & Handover",
    description:
      "Pipeline de build/deploy, ambientes, observabilidade básica, documentação de operação e sessão de handover com o time do cliente.",
    hoursByRoleKey: { arquiteto: 4, "dev-senior": 24 },
  },
];

export interface KnowledgeDocSeed {
  title: string;
  kind: KnowledgeKind;
  content: string;
}

/** Corpus fictício da Aurora Studio usado no tenant demo (RAG). */
export const AURORA_KNOWLEDGE_DOCS: KnowledgeDocSeed[] = [
  {
    title: "Case — Portal do Associado (Cooperativa Aurora)",
    kind: "case",
    content: `# Case: Portal do Associado — Cooperativa Aurora

## Escopo
Portal web responsivo para associados de uma cooperativa de crédito regional. Funcionalidades: login com recuperação de senha, consulta de dados cadastrais, emissão de segunda via de boletos, histórico de atendimentos, atualização cadastral com upload de documentos e canal de solicitações.

## Premissas
- Sistema de cobrança legado expõe API REST com autenticação por token e documentação parcial.
- Identidade visual existente (manual de marca) deve ser seguida.
- Três integrações: cobrança, cadastro e protocolo de atendimento.
- Equipe do cliente disponível para validações semanais.

## Esforço real (horas por papel)
- Descoberta e requisitos: 48 h (PO 24, arquiteto 16, dev sênior 8)
- UX Research + UI Design: 72 h (designer 64, PO 8)
- Backend/API: 136 h (dev sênior 32, dev pleno 88, QA 16)
- Frontend Web: 104 h (dev pleno 88, designer 8, QA 8)
- Integrações: 56 h (dev sênior 32, dev pleno 16, arquiteto 8)
- QA e testes: 36 h (QA 32, PO 4)
- DevOps e handover: 20 h (dev sênior 16, arquiteto 4)
Total aproximado: 472 h.

## Prazo e time
4 sprints de 2 semanas com 2 devs pleno, 1 dev sênior, 0,5 designer, 0,5 QA, 0,5 arquiteto e 0,5 PO.

## Lições aprendidas
- A documentação incompleta da API legada consumiu cerca de 25% a mais de horas em integração.
- Validar regras de cadastro com o PO antes do UI Design evitou retrabalho de 16 h.
- Para portais de associados com integração legada, reservar 40–60 h adicionais de integração e testes de contrato.
- Sessões semanais de validação com o cliente mantiveram o escopo sob controle.`,
  },
  {
    title: "Case — App de Field Service (Logística Norte)",
    kind: "case",
    content: `# Case: App de Field Service — Logística Norte

## Escopo
Aplicativo mobile offline-first para técnicos de manutenção em campo: lista de ordens de serviço, checklist de atividades, registro de fotos, coleta de assinatura do cliente, sincronização quando houver conexão e painel web para despacho e acompanhamento.

## Premissas
- 80 técnicos distribuídos em 3 regiões com conectividade instável.
- Modo offline obrigatório: criação e edição de OS sem internet, sincronização posterior com resolução de conflitos simples (última escrita vence por campo).
- Integração com ERP para ordens de serviço e cadastro de clientes.
- Publicação nas lojas Android e iOS.

## Esforço real (horas por papel)
- Descoberta e requisitos: 48 h
- UX Research + UI Design + Design System: 132 h
- App Mobile: 176 h (dev pleno 120, dev sênior 32, QA 24)
- Backend/API: 120 h (dev sênior 32, dev pleno 64, QA 16, arquiteto 8)
- Integrações: 40 h
- QA e testes em dispositivos: 44 h
- DevOps, deploy e handover: 28 h
Total aproximado: 588 h.

## Prazo e time
6 sprints de 2 semanas. Time: 2 devs pleno, 1 dev sênior, 1 designer, 1 QA, 0,5 arquiteto, 0,5 PO.

## Lições aprendidas
- Offline-first com sincronização adicionou 30–35% sobre a estimativa inicial do app mobile.
- Testes em dispositivos reais (Android antigos e iPhones) custaram 20 h extras; prever no orçamento.
- Fotos e assinaturas exigem política de compressão e armazenamento local; incluir no design técnico.
- Treinamento dos técnicos e material de apoio não estavam no escopo inicial e geraram aditivo.`,
  },
  {
    title: "Case — E-commerce B2B (Distribuidora Central)",
    kind: "case",
    content: `# Case: E-commerce B2B — Distribuidora Central

## Escopo
Plataforma de vendas B2B com catálogo de produtos, tabelas de preço por cliente, carrinho e pedidos, histórico de compras, painel de aprovação de pedidos e integração com ERP para estoque, clientes e faturamento.

## Premissas
- Catálogo com cerca de 4.000 SKUs e variações de embalagem.
- Preço e condição de pagamento variam por grupo de cliente; regras vindas do ERP.
- Aprovação de pedidos por alçada (comprador → gerente).
- Integração síncrona com ERP para consulta de estoque e assíncrona para criação de pedidos.

## Esforço real (horas por papel)
- Descoberta e requisitos: 64 h
- UX Research + UI Design: 84 h
- Backend/API: 208 h (regras de preço, pedidos, alçadas e integração)
- Frontend Web: 148 h
- Integrações ERP: 80 h
- QA e testes: 56 h
- DevOps e handover: 28 h
Total aproximado: 668 h.

## Prazo e time
5 sprints de 2 semanas. Time: 2 devs pleno, 1 dev sênior, 1 designer, 1 QA, 0,5 arquiteto, 0,5 PO.

## Lições aprendidas
- Regras de preço por grupo de cliente foram o maior risco de backend; modelar e validar com o comercial antes de codar (reservar 20% a mais de backend).
- A integração com ERP representou 80 h isoladas; sempre estimar separadamente de "Backend/API".
- Testes de regressão com dados reais anonimizados evitaram incidentes no go-live.
- Homologação do cliente levou 2 semanas extras fora das sprints de desenvolvimento.`,
  },
  {
    title: "Case — Integração ERP + BI (Indústria Vega)",
    kind: "case",
    content: `# Case: Integração ERP + BI — Indústria Vega

## Escopo
Pipelines de dados para extrair informações de vendas, produção e estoque de um ERP legado, tratá-las e disponibilizá-las em dashboards gerenciais (vendas por região, ruptura de estoque, margem por produto).

## Premissas
- ERP com banco relacional legado e acesso somente leitura.
- Atualização diária dos dados; janela de carga noturna.
- Cinco dashboards principais com filtros por período, filial e família de produto.
- Sem escrita no ERP.

## Esforço real (horas por papel)
- Descoberta e mapeamento de dados: 40 h
- Pipelines de extração e transformação: 120 h (dev sênior 64, dev pleno 56)
- Modelagem e dashboards: 88 h (dev pleno 48, designer 24, QA 16)
- QA de dados e validação com usuários: 36 h
- Deploy e documentação: 16 h
Total aproximado: 300 h em 3 sprints.

## Lições aprendidas
- Qualidade dos dados de origem é o maior risco: incluir perfilamento e regras de limpeza no escopo.
- Validar métricas com a diretoria antes de construir dashboards.
- Projetos de BI têm menos horas de design do que produtos web, mas exigem mais validação de dados.`,
  },
  {
    title: "Case — SaaS de Agendamento (Clínica Bem Estar)",
    kind: "case",
    content: `# Case: SaaS de Agendamento — Clínica Bem Estar

## Escopo
Produto SaaS multi-tenant para clínicas: agenda por profissional, agendamento online pelo paciente, confirmação e lembretes por e-mail/WhatsApp, prontuário simples, controle de repasses e assinatura mensal.

## Premissas
- Multi-tenant com isolamento lógico por clínica.
- Integração com gateway de pagamento para assinaturas e com provedor de WhatsApp para lembretes.
- Regras de agenda: duração por procedimento, bloqueios e recorrência.
- Conformidade básica com LGPD para dados de saúde (controle de acesso e auditoria).

## Esforço real (horas por papel)
- Descoberta e requisitos: 56 h
- UX Research + UI Design + Design System: 120 h
- Backend/API multi-tenant: 188 h
- Frontend Web: 132 h
- Integrações (pagamento + WhatsApp): 52 h
- QA e testes: 52 h
- DevOps e handover: 24 h
Total aproximado: 624 h em 5 sprints.

## Lições aprendidas
- Multi-tenancy e auditoria LGPD adicionaram cerca de 15% ao backend.
- Conciliação de pagamentos e estados de assinatura geraram 24 h extras; prever desde o início se houver cobrança recorrente.
- Notificações por WhatsApp têm custo variável e regras de template; validar com o cliente antes do desenvolvimento.`,
  },
  {
    title: "Proposta resumida — Plataforma de Cursos (Educa Mais)",
    kind: "proposal",
    content: `# Proposta resumida — Plataforma de Cursos Online (Educa Mais)

## Contexto
Escola de cursos profissionalizantes precisa lançar uma plataforma própria de cursos online com matrícula, pagamento, área do aluno, consumo de vídeo e certificados.

## Escopo proposto
- Descoberta e requisitos (40 h)
- UI Design com base em identidade existente (64 h)
- Backend/API: autenticação, cursos, aulas, matrículas, progresso, certificados (176 h)
- Frontend Web: catálogo, checkout, player e área do aluno (140 h)
- Integrações: gateway de pagamento e emissão de certificado (48 h)
- QA e testes (40 h)
- Deploy e handover (20 h)
Total estimado: 528 h, 4 sprints de 2 semanas.

## Premissas
- Gateway de pagamento já contratado pelo cliente.
- Vídeos hospedados em provedor externo (Vimeo ou similar).
- Conteúdo dos cursos e identidade visual fornecidos pelo cliente.

## Exclusões
- Produção de vídeo, edição de conteúdo e suporte a alunos.
- Aplicativo mobile nativo (a plataforma será responsiva).
- Emissão de nota fiscal (responsabilidade do sistema financeiro do cliente).

## Observações comerciais
- A proposta previa 10% de contingência e equipe dedicada de 2 devs pleno, 1 dev sênior, 1 designer parcial e 1 QA parcial.
- Validade da proposta: 15 dias. Pagamento sugerido: 30% na assinatura e o restante por sprint.`,
  },
  {
    title: "Guia interno de estimativa — Aurora Studio",
    kind: "guide",
    content: `# Guia interno de estimativa — Aurora Studio

## Princípios
1. Toda estimativa é feita por entregável e por papel, com horas inteiras.
2. Premissas e exclusões são obrigatórias: o que não está escrito não está vendido.
3. O preço só é calculado depois de horas e time definidos.
4. Contingência padrão de 10% sobre horas/custos diretos; margem alvo de 20% e impostos de 10% (revisar por contrato).

## Heurísticas de esforço
- Descoberta: 5% a 8% do total de horas do projeto.
- QA: 10% a 15% das horas de desenvolvimento (backend + frontend + mobile).
- DevOps/deploy/handover: 20 a 32 h em projetos pequenos e médios.
- Design System novo: 32 a 48 h adicionais quando o cliente não tem componentes definidos.
- Integração com sistema legado: multiplicar por 1,2 a 1,3 as horas de integração/backend relacionadas.
- App offline-first com sincronização: +25% a +35% nas horas do app mobile e backend de sincronização.
- Pagamentos/assinatura recorrente: +15% a +20% no backend, mais 24 a 40 h para conciliação e estados.
- Multi-tenant: +15% no backend e +12 a 20 h de auditoria/controles LGPD.
- Conectividade instável ou upload de arquivos/fotos: prever compressão, armazenamento e testes extras.

## Capacidade
- Sprint padrão de 2 semanas.
- Horas faturáveis por pessoa/semana: 32 h (80% de 40 h).
- Capacidade do time por sprint = soma de pessoas por papel × 32 h × 2.
- Sprints = maior entre demanda total ÷ capacidade total e a necessidade de cada papel isoladamente.
- Arredondar sempre para cima; gargalos por papel (ex.: um único dev sênior) costumam determinar o prazo.

## Checklist antes de fechar a estimativa
- [ ] O escopo lista integrações, perfis de usuário, relatórios e requisitos não funcionais?
- [ ] Premissas e exclusões estão explícitas?
- [ ] Há riscos com impacto e mitigação?
- [ ] O time tem capacidade para todos os papéis com horas alocadas?
- [ ] A faixa otimista/pessimista foi comunicada como referência, não como promessa?`,
  },
];

export interface SampleEstimateSeed {
  title: string;
  clientName: string;
  brief: string;
  summary: string;
  deliverables: Array<{
    templateName: string;
    complexity: Complexity;
    hoursByRoleKey: Record<string, number>;
  }>;
  team: Array<{ roleKey: string; people: number }>;
  assumptions: string[];
  exclusions: string[];
  risks: Array<{ description: string; impact: Complexity; mitigation: string }>;
  sourceTitles: string[];
  createdAt: string;
  finalizedAt: string;
}

/** Duas estimativas prontas no tenant demo (totais são calculados pelo motor no seed). */
export const AURORA_SAMPLE_ESTIMATES: SampleEstimateSeed[] = [
  {
    title: "Portal do Associado — Cooperativa X",
    clientName: "Cooperativa X",
    brief:
      "Portal web responsivo para associados de uma cooperativa de crédito. Precisa de login, consulta e atualização cadastral, segunda via de boletos, histórico de atendimentos e integração com o sistema de cobrança legado. Identidade visual já existe. Equipe do cliente disponível para validação semanal.",
    summary:
      "Portal web responsivo para associados com área autenticada, atualização cadastral, segunda via de boletos, histórico de atendimentos e integração com o sistema legado de cobrança.",
    deliverables: [
      {
        templateName: "Descoberta & Requisitos",
        complexity: "medium",
        hoursByRoleKey: { arquiteto: 16, po: 24, "dev-senior": 8 },
      },
      {
        templateName: "UX Research",
        complexity: "low",
        hoursByRoleKey: { designer: 16, po: 8 },
      },
      {
        templateName: "UI Design",
        complexity: "medium",
        hoursByRoleKey: { designer: 48, po: 4 },
      },
      {
        templateName: "Backend/API",
        complexity: "medium",
        hoursByRoleKey: { arquiteto: 8, "dev-senior": 32, "dev-pleno": 80, qa: 16 },
      },
      {
        templateName: "Frontend Web",
        complexity: "medium",
        hoursByRoleKey: { designer: 8, "dev-pleno": 80, qa: 16 },
      },
      {
        templateName: "Integrações",
        complexity: "high",
        hoursByRoleKey: { arquiteto: 8, "dev-senior": 32, "dev-pleno": 16 },
      },
      {
        templateName: "QA & Testes",
        complexity: "medium",
        hoursByRoleKey: { po: 4, qa: 32 },
      },
      {
        templateName: "DevOps, Deploy & Handover",
        complexity: "low",
        hoursByRoleKey: { arquiteto: 4, "dev-senior": 16 },
      },
    ],
    team: [
      { roleKey: "arquiteto", people: 0.5 },
      { roleKey: "dev-senior", people: 1 },
      { roleKey: "dev-pleno", people: 2 },
      { roleKey: "designer", people: 1 },
      { roleKey: "qa", people: 1 },
      { roleKey: "po", people: 0.5 },
    ],
    assumptions: [
      "O sistema de cobrança legado expõe API REST com autenticação por token.",
      "Identidade visual e conteúdo institucional serão fornecidos pelo cliente.",
      "Validações semanais com o cliente para aprovação de fluxos.",
      "Hospedagem em nuvem contratada e gerenciada pelo cliente.",
    ],
    exclusions: [
      "Aplicativo mobile nativo (o portal será responsivo).",
      "Migração de dados históricos do sistema legado.",
      "Treinamento presencial de atendentes e suporte pós-go-live.",
    ],
    risks: [
      {
        description: "Documentação incompleta da API legada de cobrança.",
        impact: "high",
        mitigation: "Sessão técnica de descoberta da API na primeira sprint e testes de contrato antecipados.",
      },
      {
        description: "Mudanças de regras cadastrais durante o desenvolvimento.",
        impact: "medium",
        mitigation: "Validar regras com o PO antes do UI Design e congelar escopo ao fim da descoberta.",
      },
      {
        description: "Baixa adesão dos associados ao novo canal.",
        impact: "low",
        mitigation: "Fluxos guiados e comunicados prontos para a área de marketing do cliente.",
      },
    ],
    sourceTitles: ["Case — Portal do Associado (Cooperativa Aurora)", "Guia interno de estimativa — Aurora Studio"],
    createdAt: "2026-12-08T13:00:00.000Z",
    finalizedAt: "2026-12-09T17:30:00.000Z",
  },
  {
    title: "App de Field Service — Logística Y",
    clientName: "Logística Y",
    brief:
      "Aplicativo mobile offline-first para 80 técnicos de manutenção em campo: ordens de serviço, checklist, fotos, assinatura do cliente, sincronização quando houver conexão e painel web para despacho. Integração com ERP para ordens e cadastro de clientes. Publicação Android e iOS.",
    summary:
      "Aplicativo mobile offline-first para técnicos em campo com ordens de serviço, checklist, fotos e assinatura, sincronização com o backend, painel web de despacho e integração com o ERP.",
    deliverables: [
      {
        templateName: "Descoberta & Requisitos",
        complexity: "medium",
        hoursByRoleKey: { arquiteto: 16, po: 24, "dev-senior": 8 },
      },
      {
        templateName: "UX Research",
        complexity: "medium",
        hoursByRoleKey: { designer: 24, po: 8 },
      },
      {
        templateName: "UI Design",
        complexity: "medium",
        hoursByRoleKey: { designer: 56, po: 4 },
      },
      {
        templateName: "Design System",
        complexity: "low",
        hoursByRoleKey: { designer: 16, "dev-pleno": 8 },
      },
      {
        templateName: "App Mobile",
        complexity: "high",
        hoursByRoleKey: { designer: 8, "dev-senior": 24, "dev-pleno": 120, qa: 24 },
      },
      {
        templateName: "Backend/API",
        complexity: "high",
        hoursByRoleKey: { arquiteto: 8, "dev-senior": 32, "dev-pleno": 64, qa: 16 },
      },
      {
        templateName: "Integrações",
        complexity: "medium",
        hoursByRoleKey: { arquiteto: 8, "dev-senior": 24, "dev-pleno": 8 },
      },
      {
        templateName: "QA & Testes",
        complexity: "high",
        hoursByRoleKey: { po: 4, qa: 40 },
      },
      {
        templateName: "DevOps, Deploy & Handover",
        complexity: "medium",
        hoursByRoleKey: { arquiteto: 4, "dev-senior": 20 },
      },
    ],
    team: [
      { roleKey: "arquiteto", people: 0.5 },
      { roleKey: "dev-senior", people: 1 },
      { roleKey: "dev-pleno", people: 2 },
      { roleKey: "designer", people: 1 },
      { roleKey: "qa", people: 1 },
      { roleKey: "po", people: 0.5 },
    ],
    assumptions: [
      "O ERP do cliente permite integração via API ou banco intermediário de leitura.",
      "Modo offline com sincronização posterior e resolução de conflitos simples por campo.",
      "Contas de desenvolvedor nas lojas Android e iOS fornecidas pelo cliente.",
      "Dispositivos dos técnicos gerenciados pela TI do cliente.",
    ],
    exclusions: [
      "Aquisição ou configuração de dispositivos móveis.",
      "Treinamento presencial de técnicos (será entregue material de apoio).",
      "Aplicativo nativo separado para iOS e Android (será híbrido).",
      "Relatórios gerenciais avançados no painel web.",
    ],
    risks: [
      {
        description: "Sincronização offline com conflitos de edição entre técnicos.",
        impact: "high",
        mitigation: "Definir estratégia de resolução de conflitos na descoberta e cobrir com testes dedicados.",
      },
      {
        description: "API do ERP indisponível ou com documentação incompleta.",
        impact: "medium",
        mitigation: "Validar contrato de integração na primeira sprint e prever camada de adaptação.",
      },
      {
        description: "Testes em dispositivos reais e publicação nas lojas atrasarem.",
        impact: "medium",
        mitigation: "Iniciar contas e builds de homologação já na segunda sprint.",
      },
    ],
    sourceTitles: [
      "Case — App de Field Service (Logística Norte)",
      "Guia interno de estimativa — Aurora Studio",
    ],
    createdAt: "2026-12-14T11:30:00.000Z",
    finalizedAt: "2026-12-15T16:45:00.000Z",
  },
];
