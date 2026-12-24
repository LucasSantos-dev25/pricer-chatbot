import { describe, expect, it, vi } from "vitest";
import type { PricingConfig, Role } from "../engine/types";
import type { McpContext } from "./context";
import { InProcessMcpClient } from "./client";

const config: PricingConfig = {
  overheadBp: 1_500,
  taxBp: 1_000,
  marginBp: 2_000,
  contingencyBp: 1_000,
  sprintWeeks: 2,
  hoursPerWeekPerPerson: 32,
};

const roles: Role[] = [
  { id: "dev", name: "Dev Pleno", costPerHourCents: 8_000 },
  { id: "designer", name: "Designer", costPerHourCents: 7_000 },
  { id: "qa", name: "QA", costPerHourCents: 6_000 },
];

const deliverables = [
  { name: "Backend/API", hoursByRole: { dev: 120 } },
  { name: "Frontend Web", hoursByRole: { dev: 80 } },
  { name: "UX/UI", hoursByRole: { designer: 30 } },
  { name: "QA", hoursByRole: { qa: 20 } },
];

const team = [
  { roleId: "dev", people: 2 },
  { roleId: "designer", people: 1 },
  { roleId: "qa", people: 1 },
];

function makeContext(overrides: Partial<McpContext> = {}): McpContext {
  return {
    orgId: "org-a",
    getPricingConfig: vi.fn(async () => ({
      orgId: "org-a",
      orgName: "Aurora",
      brandColor: "#4F46E5",
      currency: "BRL",
      config,
      roles,
      defaultPeople: { dev: 2, designer: 1, qa: 1 },
    })),
    getDeliverableCatalog: vi.fn(async () => [
      { id: "t1", name: "Backend/API", description: "APIs", defaultHours: { dev: 80 } },
    ]),
    retrieveSimilarProjects: vi.fn(async () => [
      {
        chunkId: "c1",
        documentId: "d1",
        title: "Case E-commerce",
        kind: "case",
        content: "Escopo parecido com o briefing.",
        score: 0.91,
      },
    ]),
    ...overrides,
  };
}

async function withClient<T>(ctx: McpContext, fn: (client: InProcessMcpClient) => Promise<T>): Promise<T> {
  const client = await InProcessMcpClient.connect(ctx);
  try {
    return await fn(client);
  } finally {
    await client.disconnect();
  }
}

describe("servidor MCP — tools de domínio", () => {
  it("registra exatamente as 5 tools esperadas e nenhuma aceita orgId no input", async () => {
    await withClient(makeContext(), async (client) => {
      const names = await client.listToolNames();
      expect(names.sort()).toEqual(
        [
          "calculate_estimate",
          "get_deliverable_catalog",
          "get_pricing_config",
          "plan_schedule",
          "retrieve_similar_projects",
        ].sort(),
      );
    });
  });

  it("get_pricing_config retorna config, papéis e pessoas sugeridas do contexto", async () => {
    await withClient(makeContext(), async (client) => {
      const result = await client.callTool<{
        orgId: string;
        config: PricingConfig;
        roles: Role[];
        defaultPeople: Record<string, number>;
      }>("get_pricing_config");
      expect(result.orgId).toBe("org-a");
      expect(result.config).toEqual(config);
      expect(result.roles).toHaveLength(3);
      expect(result.defaultPeople.dev).toBe(2);
    });
  });

  it("get_deliverable_catalog retorna os templates da organização", async () => {
    await withClient(makeContext(), async (client) => {
      const result = await client.callTool<{ templates: Array<{ name: string }> }>("get_deliverable_catalog");
      expect(result.templates).toHaveLength(1);
      expect(result.templates[0].name).toBe("Backend/API");
    });
  });

  it("retrieve_similar_projects repassa query/limit e devolve trechos com score", async () => {
    const ctx = makeContext();
    await withClient(ctx, async (client) => {
      const result = await client.callTool<{ results: Array<{ title: string; score: number }> }>(
        "retrieve_similar_projects",
        { query: "portal de associados com boleto", limit: 3 },
      );
      expect(result.results).toHaveLength(1);
      expect(result.results[0].title).toBe("Case E-commerce");
      expect(ctx.retrieveSimilarProjects).toHaveBeenCalledWith("portal de associados com boleto", 3);
    });
  });

  it("retrieve_similar_projects usa limite padrão 5 e rejeita query curta", async () => {
    const ctx = makeContext();
    await withClient(ctx, async (client) => {
      await client.callTool("retrieve_similar_projects", { query: "portal de associados" });
      expect(ctx.retrieveSimilarProjects).toHaveBeenCalledWith("portal de associados", 5);
      await expect(client.callTool("retrieve_similar_projects", { query: "ab" })).rejects.toThrow(
        /inválida|3 caracteres|invalid arguments/i,
      );
    });
  });

  it("calculate_estimate usa o motor determinístico com o rate card do contexto", async () => {
    await withClient(makeContext(), async (client) => {
      const result = await client.callTool<{
        totals: { priceCents: number; priceLowCents: number; priceHighCents: number };
        currency: string;
      }>("calculate_estimate", { deliverables, team });
      expect(result.currency).toBe("BRL");
      expect(result.totals.priceCents).toBe(3_487_786);
      expect(result.totals.priceLowCents).toBe(2_964_618);
      expect(result.totals.priceHighCents).toBe(4_534_121);
    });
  });

  it("plan_schedule calcula sprints, semanas e gargalo", async () => {
    await withClient(makeContext(), async (client) => {
      const result = await client.callTool<{
        sprints: number;
        weeks: number;
        capacityPerSprint: number;
        bottlenecks: string[];
      }>("plan_schedule", { deliverables, team });
      expect(result.sprints).toBe(2);
      expect(result.weeks).toBe(4);
      expect(result.capacityPerSprint).toBe(256);
      expect(result.bottlenecks).toEqual(["dev"]);
    });
  });

  it("ignora orgId injetado no input (contexto é a única fonte de tenant)", async () => {
    const ctx = makeContext();
    await withClient(ctx, async (client) => {
      const result = await client.callTool<{ orgId: string }>("get_pricing_config", { orgId: "org-b" });
      expect(result.orgId).toBe("org-a");
      expect(ctx.getPricingConfig).toHaveBeenCalledTimes(1);
    });
  });

  it("retorna erro de validação do motor sem derrubar o servidor", async () => {
    await withClient(makeContext(), async (client) => {
      await expect(
        client.callTool("calculate_estimate", {
          deliverables,
          team: team.filter((member) => member.roleId !== "designer"),
        }),
      ).rejects.toThrow(/Designer/);
    });
  });
});
