import { describe, expect, it } from "vitest";
import { DecompositionError, sanitizeDecomposition, type SanitizeContext } from "./sanitize";

const ctx: SanitizeContext = {
  roleIds: ["dev", "designer"],
  sources: [
    { id: "F1", documentId: "doc-1", chunkId: "chunk-1", title: "Case E-commerce B2B", excerpt: "Escopo parecido." },
    { id: "F2", documentId: "doc-2", chunkId: "chunk-2", title: "Guia interno", excerpt: "Premissas de estimativa." },
  ],
};

function validRaw(overrides: Record<string, unknown> = {}) {
  return {
    title: "Portal do Associado",
    clientName: "Cooperativa X",
    summary: "Portal web para associados com área autenticada, emissão de segunda via e histórico de atendimentos.",
    deliverables: [
      {
        name: "Backend/API",
        description: "APIs de autenticação, associados e segunda via.",
        complexity: "medium",
        hoursByRole: [
          { roleId: "dev", hours: 80 },
          { roleId: "dev", hours: 20 },
        ],
      },
      {
        name: "UI Design",
        description: "Telas do portal e fluxo de segunda via.",
        complexity: "low",
        hoursByRole: [{ roleId: "designer", hours: 24 }],
      },
      {
        name: "Integração legado",
        description: "Integração com sistema de cobrança existente.",
        complexity: "high",
        hoursByRole: [{ roleId: "fantasma", hours: 999 }],
      },
    ],
    assumptions: ["Sistema legado expõe API REST."],
    exclusions: ["Treinamento de usuários."],
    risks: [{ description: "API legada instável.", impact: "medium", mitigation: "Camada de retry e monitoramento." }],
    citations: ["[F1]", "f2", "F1", "F9"],
    ...overrides,
  };
}

describe("sanitizeDecomposition", () => {
  it("normaliza entregáveis, horas, citações e remove papel desconhecido", () => {
    const result = sanitizeDecomposition(validRaw(), ctx);

    expect(result.title).toBe("Portal do Associado");
    expect(result.clientName).toBe("Cooperativa X");
    expect(result.deliverables).toEqual([
      {
        id: "d1",
        name: "Backend/API",
        description: "APIs de autenticação, associados e segunda via.",
        complexity: "medium",
        hoursByRole: { dev: 100 },
      },
      {
        id: "d2",
        name: "UI Design",
        description: "Telas do portal e fluxo de segunda via.",
        complexity: "low",
        hoursByRole: { designer: 24 },
      },
    ]);
    expect(result.totalHours).toBe(124);
    expect(result.citations.map((source) => source.id)).toEqual(["F1", "F2"]);
  });

  it("transforma clientName vazio em null", () => {
    const result = sanitizeDecomposition(validRaw({ clientName: "  " }), ctx);
    expect(result.clientName).toBeNull();
  });

  it("rejeita resumo com valor monetário", () => {
    const raw = validRaw({ summary: "Portal completo com orçamento estimado em R$ 50.000 para o cliente." });
    expect(() => sanitizeDecomposition(raw, ctx)).toThrowError(DecompositionError);
    expect(() => sanitizeDecomposition(raw, ctx)).toThrowError(/valores monetários/);
  });

  it("rejeita quando nenhum entregável sobra após sanitização", () => {
    const raw = validRaw({
      deliverables: [
        { name: "Entrega A", description: "Descrição A", complexity: "low", hoursByRole: [{ roleId: "fantasma", hours: 10 }] },
        { name: "Entrega B", description: "Descrição B", complexity: "low", hoursByRole: [{ roleId: "dev", hours: 0 }] },
        { name: "Entrega C", description: "Descrição C", complexity: "low", hoursByRole: [{ roleId: "dev", hours: 0 }] },
      ],
    });
    expect(() => sanitizeDecomposition(raw, ctx)).toThrowError(/Nenhum entregável/);
  });

  it("rejeita total de horas acima do teto de sanidade", () => {
    const raw = validRaw({
      deliverables: [
        { name: "Entrega A", description: "Descrição A", complexity: "low", hoursByRole: [{ roleId: "dev", hours: 2000 }] },
        { name: "Entrega B", description: "Descrição B", complexity: "low", hoursByRole: [{ roleId: "dev", hours: 2000 }] },
        { name: "Entrega C", description: "Descrição C", complexity: "low", hoursByRole: [{ roleId: "dev", hours: 2000 }] },
      ],
    });
    expect(() => sanitizeDecomposition(raw, ctx)).toThrowError(/acima do limite de sanidade/);
  });

  it("rejeita JSON fora do schema", () => {
    expect(() => sanitizeDecomposition({ title: "x" }, ctx)).toThrowError(DecompositionError);
  });
});
