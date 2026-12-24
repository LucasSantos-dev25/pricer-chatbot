import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { jsonError, llmErrorResponse, readJsonBody } from "@/lib/api";
import { getDb } from "@/lib/db";
import * as schema from "@/lib/db/schema";
import { generateEstimate, EstimateNotFoundError } from "@/lib/estimates/orchestrator";
import { checkGenerationRateLimit } from "@/lib/rates";
import { requireOrgApi } from "@/lib/session";

export const runtime = "nodejs";
export const maxDuration = 60;

const idSchema = z.string().uuid();

const generateSchema = z.object({
  answers: z
    .array(
      z.object({
        questionId: z.string().min(1).max(40),
        question: z.string().min(1).max(400),
        answer: z.string().max(2_000),
      }),
    )
    .max(10)
    .optional(),
});

type RouteContext = { params: Promise<{ id: string }> };

/**
 * POST /api/estimates/:id/generate
 * Orquestra RAG (1 embedding) + decomposição (1 geração) + motor determinístico via MCP.
 */
export async function POST(request: Request, context: RouteContext) {
  const auth = await requireOrgApi();
  if (!auth.ok) return auth.response;
  const { user, org, isDemo } = auth.session;

  const { id } = await context.params;
  if (!idSchema.safeParse(id).success) return jsonError(404, "not_found", "Estimativa não encontrada.");

  const body = await readJsonBody(request);
  if (!body.ok) return body.response;

  const parsed = generateSchema.safeParse(body.data);
  if (!parsed.success) {
    return jsonError(422, "validation", parsed.error.issues[0]?.message ?? "Respostas inválidas.");
  }

  const db = getDb();
  const [estimate] = await db
    .select()
    .from(schema.estimates)
    .where(and(eq(schema.estimates.id, id), eq(schema.estimates.orgId, org.id)))
    .limit(1);
  if (!estimate) return jsonError(404, "not_found", "Estimativa não encontrada.");

  const rate = await checkGenerationRateLimit(db, { orgId: org.id, userId: user.id, isDemo });
  if (!rate.allowed) {
    return Response.json({ error: "rate_limit", message: rate.message }, { status: 429 });
  }

  const answers: schema.ClarificationAnswer[] =
    parsed.data.answers && parsed.data.answers.length > 0
      ? parsed.data.answers.map((item) => ({
          questionId: item.questionId,
          question: item.question,
          answer: item.answer.trim(),
        }))
      : estimate.answers;

  await db
    .update(schema.estimates)
    .set({ status: "generating", updatedAt: new Date() })
    .where(and(eq(schema.estimates.id, id), eq(schema.estimates.orgId, org.id)));

  try {
    const updated = await generateEstimate(db, { orgId: org.id, estimateId: id, answers });
    return Response.json({ id: updated.id, status: updated.status });
  } catch (error) {
    // Volta para clarificação para permitir nova tentativa sem perder o briefing.
    await db
      .update(schema.estimates)
      .set({ status: "clarifying", updatedAt: new Date() })
      .where(and(eq(schema.estimates.id, id), eq(schema.estimates.orgId, org.id)))
      .catch(() => undefined);

    if (error instanceof EstimateNotFoundError) {
      return jsonError(404, "not_found", error.message);
    }
    return llmErrorResponse(error);
  }
}
