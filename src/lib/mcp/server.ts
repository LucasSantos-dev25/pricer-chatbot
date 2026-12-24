import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { McpContext } from "./context";
import {
  calculateEstimateTool,
  estimateToolInput,
  getDeliverableCatalogTool,
  getPricingConfigTool,
  planScheduleTool,
  retrieveSimilarProjectsInput,
  retrieveSimilarProjectsTool,
} from "./tools";

function toCallResult(payload: unknown) {
  const isError = Boolean(payload && typeof payload === "object" && "error" in payload && (payload as { error?: unknown }).error === true);
  return {
    content: [{ type: "text" as const, text: JSON.stringify(payload) }],
    isError,
  };
}

/**
 * Cria um servidor MCP com as 5 tools de domínio. O contexto (orgId + loaders)
 * é injetado no fechamento — nenhuma tool aceita orgId como parâmetro.
 */
export function createMcpServer(ctx: McpContext): McpServer {
  const server = new McpServer({
    name: "pricer-chatbot",
    version: "0.1.0",
  });

  server.registerTool(
    "get_pricing_config",
    {
      title: "Configuração de precificação",
      description:
        "Retorna a configuração de precificação da organização (overhead, imposto, margem, contingência, sprint, horas/semana) e o rate card de papéis com custo/hora em centavos.",
      annotations: { readOnlyHint: true },
    },
    async () => toCallResult(await getPricingConfigTool(ctx)),
  );

  server.registerTool(
    "get_deliverable_catalog",
    {
      title: "Catálogo de entregáveis",
      description:
        "Lista os templates de entregáveis da organização com descrição e horas-base por papel (para calibrar a decomposição).",
      annotations: { readOnlyHint: true },
    },
    async () => toCallResult(await getDeliverableCatalogTool(ctx)),
  );

  server.registerTool(
    "retrieve_similar_projects",
    {
      title: "Projetos similares (RAG)",
      description:
        "Busca trechos de projetos, propostas e guias da base de conhecimento da organização semanticamente similares à consulta. Retorna título, tipo, trecho e score.",
      inputSchema: retrieveSimilarProjectsInput,
      annotations: { readOnlyHint: true },
    },
    async (args) => toCallResult(await retrieveSimilarProjectsTool(ctx, args)),
  );

  server.registerTool(
    "calculate_estimate",
    {
      title: "Calcular preço",
      description:
        "Calcula custo, preço recomendado, faixa otimista/pessimista e composição (custo, overhead, impostos, margem) em centavos usando o motor determinístico e a configuração da organização. O LLM nunca calcula dinheiro.",
      inputSchema: estimateToolInput,
      annotations: { readOnlyHint: true },
    },
    async (args) => toCallResult(await calculateEstimateTool(ctx, args)),
  );

  server.registerTool(
    "plan_schedule",
    {
      title: "Planejar cronograma",
      description:
        "Calcula o cronograma em sprints/semanas a partir das horas por papel, contingência e tamanho do time, identificando gargalos.",
      inputSchema: estimateToolInput,
      annotations: { readOnlyHint: true },
    },
    async (args) => toCallResult(await planScheduleTool(ctx, args)),
  );

  return server;
}
