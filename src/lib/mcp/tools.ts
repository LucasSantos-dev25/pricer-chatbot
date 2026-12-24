import { z } from "zod";
import { calculatePricing } from "../engine/pricing";
import { calculateSchedule } from "../engine/schedule";
import { EngineValidationError, type EstimateInput } from "../engine/types";
import type { McpContext } from "./context";

// ---------------------------------------------------------------------------
// Schemas de entrada das tools (Zod). Nenhuma tool aceita orgId.
// ---------------------------------------------------------------------------

export const retrieveSimilarProjectsInput = z.object({
  query: z.string().trim().min(3, "A consulta precisa de pelo menos 3 caracteres.").max(4_000),
  limit: z.number().int().min(1).max(10).optional(),
});

const deliverablesSchema = z
  .array(
    z.object({
      id: z.string().min(1).optional(),
      name: z.string().trim().min(1).max(120),
      description: z.string().max(800).optional(),
      complexity: z.enum(["low", "medium", "high"]).optional(),
      hoursByRole: z.record(z.string(), z.number().int().min(0).max(5_000)),
    }),
  )
  .min(1, "Informe ao menos um entregável.")
  .max(30);

const teamSchema = z
  .array(
    z.object({
      roleId: z.string().min(1),
      people: z.number().min(0).max(50),
    }),
  )
  .max(20);

export const estimateToolInput = z.object({
  deliverables: deliverablesSchema,
  team: teamSchema,
});

export type EstimateToolInput = z.infer<typeof estimateToolInput>;

export interface ToolError {
  error: true;
  message: string;
  issues?: string[];
}

function toToolError(error: unknown): ToolError {
  if (error instanceof EngineValidationError) {
    return { error: true, message: error.message, issues: error.issues };
  }
  if (error instanceof z.ZodError) {
    return { error: true, message: "Entrada inválida.", issues: error.issues.map((issue) => issue.message) };
  }
  return { error: true, message: error instanceof Error ? error.message : "Erro inesperado na tool." };
}

async function buildEstimateInput(ctx: McpContext, input: EstimateToolInput): Promise<EstimateInput> {
  const pricing = await ctx.getPricingConfig();
  return {
    config: pricing.config,
    roles: pricing.roles,
    deliverables: input.deliverables,
    team: input.team,
  };
}

// ---------------------------------------------------------------------------
// Handlers puros (chamados pelo servidor MCP). Sempre retornam objeto
// serializável; erros de validação viram { error: true, ... }.
// ---------------------------------------------------------------------------

export async function getPricingConfigTool(ctx: McpContext) {
  try {
    const pricing = await ctx.getPricingConfig();
    return {
      orgId: pricing.orgId,
      orgName: pricing.orgName,
      currency: pricing.currency,
      config: pricing.config,
      roles: pricing.roles,
      defaultPeople: pricing.defaultPeople,
    };
  } catch (error) {
    return toToolError(error);
  }
}

export async function getDeliverableCatalogTool(ctx: McpContext) {
  try {
    const templates = await ctx.getDeliverableCatalog();
    return { templates };
  } catch (error) {
    return toToolError(error);
  }
}

export async function retrieveSimilarProjectsTool(ctx: McpContext, rawInput: unknown) {
  try {
    const input = retrieveSimilarProjectsInput.parse(rawInput);
    const results = await ctx.retrieveSimilarProjects(input.query, input.limit ?? 5);
    return { results };
  } catch (error) {
    return toToolError(error);
  }
}

export async function calculateEstimateTool(ctx: McpContext, rawInput: unknown) {
  try {
    const input = estimateToolInput.parse(rawInput);
    const estimateInput = await buildEstimateInput(ctx, input);
    const result = calculatePricing(estimateInput);
    return { ...result, currency: (await ctx.getPricingConfig()).currency };
  } catch (error) {
    return toToolError(error);
  }
}

export async function planScheduleTool(ctx: McpContext, rawInput: unknown) {
  try {
    const input = estimateToolInput.parse(rawInput);
    const estimateInput = await buildEstimateInput(ctx, input);
    return calculateSchedule(estimateInput);
  } catch (error) {
    return toToolError(error);
  }
}
