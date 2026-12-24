import { and, eq } from "drizzle-orm";
import type { Database } from "../db";
import * as schema from "../db/schema";
import type {
  EstimateResult,
  PricingConfig,
  Role,
  ScheduleResult,
} from "../engine/types";
import type { PricingResult } from "../engine/types";
import { decomposeBriefing } from "../llm/decompose";
import { InProcessMcpClient } from "../mcp/client";
import type { CatalogTemplate, OrgPricingContext, RetrievedChunk } from "../mcp/context";
import { createDbMcpContext } from "../mcp/db-context";
import type { SanitizeSource } from "../llm/sanitize";

export class EstimateNotFoundError extends Error {
  constructor() {
    super("Estimativa não encontrada.");
    this.name = "EstimateNotFoundError";
  }
}

export interface GenerateEstimateParams {
  orgId: string;
  estimateId: string;
  answers: schema.ClarificationAnswer[];
}

const MAX_SOURCES = 5;
const PROMPT_EXCERPT_CHARS = 1_400;
const STORED_EXCERPT_CHARS = 420;

function truncate(text: string, max: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length <= max ? clean : `${clean.slice(0, max - 1).trimEnd()}…`;
}

/**
 * Orquestração determinística da geração:
 * MCP get_pricing_config → get_deliverable_catalog → retrieve_similar_projects
 * → LLM decompose (horas, sem dinheiro) → MCP calculate_estimate + plan_schedule
 * → persiste snapshot e totais. Nenhum número é calculado pelo LLM.
 */
export async function generateEstimate(
  db: Database,
  params: GenerateEstimateParams,
): Promise<schema.EstimateRow> {
  const [estimate] = await db
    .select()
    .from(schema.estimates)
    .where(and(eq(schema.estimates.id, params.estimateId), eq(schema.estimates.orgId, params.orgId)))
    .limit(1);

  if (!estimate) throw new EstimateNotFoundError();

  const mcpCtx = createDbMcpContext(params.orgId);
  const client = await InProcessMcpClient.connect(mcpCtx);

  try {
    const pricing = await client.callTool<OrgPricingContext>("get_pricing_config");
    const { templates } = await client.callTool<{ templates: CatalogTemplate[] }>("get_deliverable_catalog");

    const roleNameById = new Map(pricing.roles.map((role) => [role.id, role.name]));
    const answersText = params.answers
      .filter((item) => item.answer.trim().length > 0)
      .map((item) => `${item.question} ${item.answer}`)
      .join("\n");
    const retrievalQuery = truncate(`${estimate.brief}\n${answersText}`, 4_000);

    let retrieved: RetrievedChunk[] = [];
    try {
      const response = await client.callTool<{ results: RetrievedChunk[] }>("retrieve_similar_projects", {
        query: retrievalQuery,
        limit: MAX_SOURCES,
      });
      retrieved = response.results;
    } catch (error) {
      // Sem embeddings disponíveis (ex.: chave ausente), segue sem fontes.
      console.warn("[orchestrator] Falha na recuperação semântica; seguindo sem fontes:", error);
    }

    const promptSources: SanitizeSource[] = retrieved.slice(0, MAX_SOURCES).map((chunk, index) => ({
      id: `F${index + 1}`,
      documentId: chunk.documentId,
      chunkId: chunk.chunkId,
      title: chunk.title,
      excerpt: truncate(chunk.content, PROMPT_EXCERPT_CHARS),
    }));

    const decomposition = await decomposeBriefing({
      briefing: estimate.brief,
      answers: params.answers.map((item) => ({ question: item.question, answer: item.answer })),
      roles: pricing.roles.map((role) => ({ id: role.id, name: role.name })),
      catalog: templates.map((template) => ({
        name: template.name,
        description: template.description,
        defaultHoursByRoleName: Object.entries(template.defaultHours)
          .map(([roleId, hours]) => ({ roleName: roleNameById.get(roleId) ?? "Papel removido", hours }))
          .filter((entry) => entry.hours > 0),
      })),
      sources: promptSources,
    });

    const deliverables: schema.StoredDeliverable[] = decomposition.deliverables.map((deliverable) => ({
      id: deliverable.id,
      name: deliverable.name,
      description: deliverable.description,
      complexity: deliverable.complexity,
      hoursByRole: deliverable.hoursByRole,
    }));

    // Time inicial proposto: pessoas sugeridas por papel (onboarding/seed), mínimo 1.
    const usedRoleIds = new Set<string>();
    for (const deliverable of deliverables) {
      for (const [roleId, hours] of Object.entries(deliverable.hoursByRole)) {
        if (hours > 0) usedRoleIds.add(roleId);
      }
    }
    const team: Array<{ roleId: string; people: number }> = pricing.roles
      .filter((role) => usedRoleIds.has(role.id))
      .map((role) => ({
        roleId: role.id,
        people: pricing.defaultPeople[role.id] && pricing.defaultPeople[role.id] > 0 ? pricing.defaultPeople[role.id] : 1,
      }));

    const toolPayload = {
      deliverables: deliverables.map((deliverable) => ({
        id: deliverable.id,
        name: deliverable.name,
        description: deliverable.description,
        complexity: deliverable.complexity,
        hoursByRole: deliverable.hoursByRole,
      })),
      team,
    };

    const pricingResult = await client.callTool<PricingResult & { currency: string }>("calculate_estimate", toolPayload);
    const schedule = await client.callTool<ScheduleResult>("plan_schedule", toolPayload);

    const totals: EstimateResult = {
      totals: pricingResult.totals,
      byRole: pricingResult.byRole,
      byDeliverable: pricingResult.byDeliverable,
      schedule,
    };

    const sources: schema.StoredSource[] = decomposition.citations.map((citation) => ({
      documentId: citation.documentId,
      chunkId: citation.chunkId,
      title: citation.title,
      excerpt: truncate(citation.excerpt, STORED_EXCERPT_CHARS),
    }));

    const config: PricingConfig = pricing.config;
    const roles: Role[] = pricing.roles;
    const now = new Date();

    const answersMessage = params.answers
      .filter((item) => item.answer.trim().length > 0)
      .map((item) => `• ${item.question}\n  ${item.answer}`)
      .join("\n");

    const messages: schema.ChatMessage[] = [
      ...estimate.messages,
      ...(answersMessage
        ? [{ role: "user" as const, content: `Respostas de clarificação:\n${answersMessage}`, createdAt: now.toISOString() }]
        : []),
      {
        role: "assistant" as const,
        content: decomposition.summary,
        createdAt: now.toISOString(),
      },
    ];

    const [updated] = await db
      .update(schema.estimates)
      .set({
        title: decomposition.title.slice(0, 120),
        clientName: decomposition.clientName,
        summary: decomposition.summary,
        status: "review",
        answers: params.answers,
        messages,
        team,
        deliverables,
        assumptions: decomposition.assumptions,
        exclusions: decomposition.exclusions,
        risks: decomposition.risks,
        sources,
        snapshot: { config, roles },
        totals,
        updatedAt: now,
        finalizedAt: null,
      })
      .where(and(eq(schema.estimates.id, params.estimateId), eq(schema.estimates.orgId, params.orgId)))
      .returning();

    return updated;
  } finally {
    await client.disconnect();
  }
}
