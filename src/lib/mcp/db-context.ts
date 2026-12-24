import { asc, eq } from "drizzle-orm";
import { getDb } from "../db";
import { deliverableTemplates, organizations, roles } from "../db/schema";
import type { PricingConfig, Role } from "../engine/types";
import { hasGoogleKey } from "../llm/errors";
import { retrieveChunks } from "../rag/retrieve";
import type { CatalogTemplate, McpContext, OrgPricingContext } from "./context";

/**
 * Contexto MCP respaldado pelo Postgres. Todas as leituras são filtradas por orgId.
 */
export function createDbMcpContext(orgId: string): McpContext {
  return {
    orgId,
    async getPricingConfig(): Promise<OrgPricingContext> {
      const db = getDb();
      const [org] = await db.select().from(organizations).where(eq(organizations.id, orgId)).limit(1);
      if (!org) throw new Error("Organização não encontrada.");

      const roleRows = await db
        .select()
        .from(roles)
        .where(eq(roles.orgId, orgId))
        .orderBy(asc(roles.sortOrder), asc(roles.createdAt));

      const config: PricingConfig = {
        overheadBp: org.overheadBp,
        taxBp: org.taxBp,
        marginBp: org.marginBp,
        contingencyBp: org.contingencyBp,
        sprintWeeks: org.sprintWeeks,
        hoursPerWeekPerPerson: org.hoursPerWeekPerPerson,
      };
      const mappedRoles: Role[] = roleRows.map((role) => ({
        id: role.id,
        name: role.name,
        costPerHourCents: role.costPerHourCents,
      }));

      const defaultPeople: Record<string, number> = {};
      for (const role of roleRows) defaultPeople[role.id] = role.defaultPeople;

      return {
        orgId: org.id,
        orgName: org.name,
        brandColor: org.brandColor,
        currency: org.currency,
        config,
        roles: mappedRoles,
        defaultPeople,
      };
    },

    async getDeliverableCatalog(): Promise<CatalogTemplate[]> {
      const db = getDb();
      const rows = await db
        .select()
        .from(deliverableTemplates)
        .where(eq(deliverableTemplates.orgId, orgId))
        .orderBy(asc(deliverableTemplates.sortOrder), asc(deliverableTemplates.createdAt));
      return rows.map((row) => ({
        id: row.id,
        name: row.name,
        description: row.description,
        defaultHours: row.defaultHours ?? {},
      }));
    },

    async retrieveSimilarProjects(query: string, limit: number) {
      // Sem chave de embedding não há como buscar semanticamente: retorna vazio
      // (o orquestrador segue sem fontes, de forma honesta).
      if (!hasGoogleKey()) return [];
      return retrieveChunks(getDb(), orgId, query, { limit });
    },
  };
}
