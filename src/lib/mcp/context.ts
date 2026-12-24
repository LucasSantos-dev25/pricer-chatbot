import type { PricingConfig, Role } from "../engine/types";
import type { RetrievedChunk } from "../rag/retrieve";

export type { RetrievedChunk };

export interface OrgPricingContext {
  orgId: string;
  orgName: string;
  brandColor: string;
  currency: string;
  config: PricingConfig;
  roles: Role[];
  /** Pessoas sugeridas por papel (roleId → pessoas), usada como time inicial. */
  defaultPeople: Record<string, number>;
}

export interface CatalogTemplate {
  id: string;
  name: string;
  description: string;
  defaultHours: Record<string, number>;
}

/**
 * Contexto injetado no servidor MCP. O orgId NUNCA vem do input das tools:
 * é resolvido pela sessão (HTTP) ou por MCP_ORG_ID (stdio).
 */
export interface McpContext {
  orgId: string;
  getPricingConfig(): Promise<OrgPricingContext>;
  getDeliverableCatalog(): Promise<CatalogTemplate[]>;
  retrieveSimilarProjects(query: string, limit: number): Promise<RetrievedChunk[]>;
}

export type McpToolName =
  | "get_pricing_config"
  | "get_deliverable_catalog"
  | "retrieve_similar_projects"
  | "calculate_estimate"
  | "plan_schedule";
