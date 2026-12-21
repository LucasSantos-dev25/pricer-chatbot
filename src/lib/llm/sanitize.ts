import type { Complexity } from "@/lib/engine/types";
import { decomposeOutputSchema, type DecomposeRisk } from "@/lib/validations";

export interface SanitizeSource {
  /** Id curto usado no prompt (ex.: "F1"). */
  id: string;
  documentId: string | null;
  chunkId: string | null;
  title: string;
  excerpt: string;
}

export interface SanitizeContext {
  roleIds: string[];
  sources: SanitizeSource[];
  /** Teto de sanidade para horas totais (default 5000). */
  maxTotalHours?: number;
}

export interface SanitizedDeliverable {
  id: string;
  name: string;
  description: string;
  complexity: Complexity;
  hoursByRole: Record<string, number>;
}

export interface SanitizedDecomposition {
  title: string;
  clientName: string | null;
  summary: string;
  deliverables: SanitizedDeliverable[];
  assumptions: string[];
  exclusions: string[];
  risks: DecomposeRisk[];
  citations: SanitizeSource[];
  totalHours: number;
}

export class DecompositionError extends Error {
  readonly issues: string[];

  constructor(issues: string | string[]) {
    const list = Array.isArray(issues) ? issues : [issues];
    super(list.join(" "));
    this.name = "DecompositionError";
    this.issues = list;
  }
}

function normalizeCitationToken(token: string): string {
  return token.trim().replace(/^\[/, "").replace(/\]$/, "").trim().toUpperCase();
}

/**
 * Valida a saída bruta do LLM e aplica as regras de confiança do servidor:
 * - apenas papéis existentes na organização;
 * - entregáveis sem horas viram descarte;
 * - citações só valem se apontarem para fontes realmente fornecidas;
 * - teto de horas para evitar alucinações grosseiras.
 */
export function sanitizeDecomposition(raw: unknown, ctx: SanitizeContext): SanitizedDecomposition {
  const parsed = decomposeOutputSchema.safeParse(raw);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((issue) => `${issue.path.join(".") || "raiz"}: ${issue.message}`);
    throw new DecompositionError(issues);
  }

  const roleIds = new Set(ctx.roleIds);
  const sourcesById = new Map(ctx.sources.map((source) => [normalizeCitationToken(source.id), source]));
  const maxTotalHours = ctx.maxTotalHours ?? 5_000;

  const deliverables: SanitizedDeliverable[] = [];
  for (const item of parsed.data.deliverables) {
    const hoursByRole: Record<string, number> = {};
    for (const entry of item.hoursByRole) {
      if (!roleIds.has(entry.roleId)) continue;
      if (!Number.isFinite(entry.hours) || entry.hours <= 0) continue;
      hoursByRole[entry.roleId] = (hoursByRole[entry.roleId] ?? 0) + entry.hours;
    }
    if (Object.keys(hoursByRole).length === 0) continue;

    deliverables.push({
      id: `d${deliverables.length + 1}`,
      name: item.name.trim(),
      description: item.description.trim(),
      complexity: item.complexity,
      hoursByRole,
    });
  }

  if (deliverables.length === 0) {
    throw new DecompositionError("Nenhum entregável com horas em papéis válidos foi retornado pelo modelo.");
  }

  const totalHours = deliverables.reduce(
    (sum, deliverable) => sum + Object.values(deliverable.hoursByRole).reduce((a, b) => a + b, 0),
    0,
  );
  if (totalHours > maxTotalHours) {
    throw new DecompositionError(
      `Total de horas (${totalHours} h) acima do limite de sanidade (${maxTotalHours} h).`,
    );
  }

  const seenCitations = new Set<string>();
  const citations: SanitizeSource[] = [];
  for (const token of parsed.data.citations) {
    const normalized = normalizeCitationToken(token);
    const source = sourcesById.get(normalized);
    if (!source || seenCitations.has(normalized)) continue;
    seenCitations.add(normalized);
    citations.push(source);
  }

  const clientName = parsed.data.clientName.trim();

  return {
    title: parsed.data.title.trim(),
    clientName: clientName.length > 0 ? clientName : null,
    summary: parsed.data.summary.trim(),
    deliverables,
    assumptions: parsed.data.assumptions.map((item) => item.trim()),
    exclusions: parsed.data.exclusions.map((item) => item.trim()),
    risks: parsed.data.risks.map((risk) => ({
      description: risk.description.trim(),
      impact: risk.impact,
      mitigation: risk.mitigation.trim(),
    })),
    citations,
    totalHours,
  };
}
