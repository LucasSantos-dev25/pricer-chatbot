import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { jsonError, readJsonBody } from "@/lib/api";
import { getDb } from "@/lib/db";
import * as schema from "@/lib/db/schema";
import { calculateEstimate, EngineValidationError } from "@/lib/engine";
import { createDbMcpContext } from "@/lib/mcp/db-context";
import { requireOrgApi } from "@/lib/session";
import { deliverableInputSchema, teamMemberSchema } from "@/lib/validations";

export const runtime = "nodejs";

const idSchema = z.string().uuid();

const patchEstimateSchema = z.object({
  title: z.string().trim().min(1, "Informe um título.").max(120).optional(),
  clientName: z.string().trim().max(120).nullable().optional(),
  deliverables: z.array(deliverableInputSchema).min(1).max(30).optional(),
  team: z.array(teamMemberSchema).max(20).optional(),
  finalize: z.boolean().optional(),
});

type RouteContext = { params: Promise<{ id: string }> };

async function loadEstimate(orgId: string, id: string) {
  const db = getDb();
  const [estimate] = await db
    .select()
    .from(schema.estimates)
    .where(and(eq(schema.estimates.id, id), eq(schema.estimates.orgId, orgId)))
    .limit(1);
  return estimate ?? null;
}

export async function GET(_request: Request, context: RouteContext) {
  const auth = await requireOrgApi();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!idSchema.safeParse(id).success) return jsonError(404, "not_found", "Estimativa não encontrada.");

  const estimate = await loadEstimate(auth.session.org.id, id);
  if (!estimate) return jsonError(404, "not_found", "Estimativa não encontrada.");

  return Response.json({ estimate });
}

/**
 * PATCH /api/estimates/:id
 * Salva edições do painel e recalcula os totais NO SERVIDOR (nunca confia no cliente).
 */
export async function PATCH(request: Request, context: RouteContext) {
  const auth = await requireOrgApi();
  if (!auth.ok) return auth.response;
  const { org } = auth.session;

  const { id } = await context.params;
  if (!idSchema.safeParse(id).success) return jsonError(404, "not_found", "Estimativa não encontrada.");

  const body = await readJsonBody(request);
  if (!body.ok) return body.response;

  const parsed = patchEstimateSchema.safeParse(body.data);
  if (!parsed.success) {
    return jsonError(422, "validation", parsed.error.issues[0]?.message ?? "Dados inválidos.", {
      issues: parsed.error.issues.map((issue) => issue.message),
    });
  }

  const estimate = await loadEstimate(org.id, id);
  if (!estimate) return jsonError(404, "not_found", "Estimativa não encontrada.");

  const patch = parsed.data;
  const now = new Date();

  const nextDeliverables = patch.deliverables
    ? patch.deliverables.map((deliverable, index) => ({
        id: deliverable.id ?? `d${index + 1}`,
        name: deliverable.name,
        description: deliverable.description ?? "",
        complexity: deliverable.complexity ?? ("medium" as const),
        hoursByRole: deliverable.hoursByRole,
      }))
    : estimate.deliverables;
  const nextTeam = patch.team ?? estimate.team;

  const recalculate = Boolean(patch.deliverables || patch.team);
  let nextTotals = estimate.totals;
  let snapshot = estimate.snapshot;

  if (recalculate) {
    try {
      if (!snapshot) {
        const pricing = await createDbMcpContext(org.id).getPricingConfig();
        snapshot = { config: pricing.config, roles: pricing.roles };
      }
      nextTotals = calculateEstimate({
        config: snapshot.config,
        roles: snapshot.roles,
        deliverables: nextDeliverables.map((deliverable) => ({
          id: deliverable.id,
          name: deliverable.name,
          description: deliverable.description,
          complexity: deliverable.complexity,
          hoursByRole: deliverable.hoursByRole,
        })),
        team: nextTeam,
      });
    } catch (error) {
      if (error instanceof EngineValidationError) {
        return jsonError(422, "engine_validation", error.issues[0] ?? "Dados inválidos para o cálculo.", {
          issues: error.issues,
        });
      }
      throw error;
    }
  }

  const nextStatus = patch.finalize ? "final" : estimate.status === "clarifying" ? "review" : estimate.status;
  const [updated] = await getDb()
    .update(schema.estimates)
    .set({
      title: patch.title ?? estimate.title,
      clientName: patch.clientName === undefined ? estimate.clientName : patch.clientName || null,
      deliverables: nextDeliverables,
      team: nextTeam,
      totals: nextTotals,
      snapshot,
      status: nextStatus,
      finalizedAt: patch.finalize ? now : nextStatus === "final" ? estimate.finalizedAt : null,
      updatedAt: now,
    })
    .where(and(eq(schema.estimates.id, id), eq(schema.estimates.orgId, org.id)))
    .returning();

  return Response.json({
    id: updated.id,
    status: updated.status,
    title: updated.title,
    clientName: updated.clientName,
    totals: updated.totals,
    updatedAt: updated.updatedAt,
  });
}

/** DELETE /api/estimates/:id — 404 para ids inexistentes ou de outra organização. */
export async function DELETE(_request: Request, context: RouteContext) {
  const auth = await requireOrgApi();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!idSchema.safeParse(id).success) return jsonError(404, "not_found", "Estimativa não encontrada.");

  const deleted = await getDb()
    .delete(schema.estimates)
    .where(and(eq(schema.estimates.id, id), eq(schema.estimates.orgId, auth.session.org.id)))
    .returning({ id: schema.estimates.id });

  if (deleted.length === 0) return jsonError(404, "not_found", "Estimativa não encontrada.");
  return Response.json({ ok: true });
}
