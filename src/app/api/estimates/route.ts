import { z } from "zod";
import { llmErrorResponse, readJsonBody } from "@/lib/api";
import { getDb } from "@/lib/db";
import { estimates } from "@/lib/db/schema";
import { clarifyBriefing } from "@/lib/llm/clarify";
import { checkGenerationRateLimit } from "@/lib/rates";
import { requireOrgApi } from "@/lib/session";

export const runtime = "nodejs";
export const maxDuration = 60;

const createEstimateSchema = z.object({
  briefing: z
    .string()
    .trim()
    .min(20, "Descreva o projeto com pelo menos 20 caracteres.")
    .max(12_000, "O briefing deve ter no máximo 12.000 caracteres."),
});

function deriveTitle(briefing: string): string {
  const firstLine = briefing.split(/\n/)[0]?.replace(/\s+/g, " ").trim() ?? "";
  if (firstLine.length < 3) return "Nova estimativa";
  return firstLine.length > 70 ? `${firstLine.slice(0, 69).trimEnd()}…` : firstLine;
}

/**
 * POST /api/estimates
 * Cria um rascunho em clarificação: 1 chamada de LLM (clarify) + até 4 perguntas.
 */
export async function POST(request: Request) {
  const auth = await requireOrgApi();
  if (!auth.ok) return auth.response;
  const { user, org, isDemo } = auth.session;

  const body = await readJsonBody(request);
  if (!body.ok) return body.response;

  const parsed = createEstimateSchema.safeParse(body.data);
  if (!parsed.success) {
    return Response.json(
      {
        error: "validation",
        message: parsed.error.issues[0]?.message ?? "Dados inválidos.",
        issues: parsed.error.issues.map((issue) => issue.message),
      },
      { status: 422 },
    );
  }

  const db = getDb();
  const rate = await checkGenerationRateLimit(db, { orgId: org.id, userId: user.id, isDemo });
  if (!rate.allowed) {
    return Response.json({ error: "rate_limit", message: rate.message }, { status: 429 });
  }

  try {
    const briefing = parsed.data.briefing;
    const questions = await clarifyBriefing(briefing);
    const now = new Date();

    const assistantIntro =
      questions.length > 0
        ? `Antes de estimar, preciso confirmar ${questions.length} ${questions.length === 1 ? "ponto" : "pontos"}. Responda abaixo ou use as respostas padrão sugeridas.`
        : "O briefing já está claro. Você pode gerar a estimativa agora.";

    const [created] = await db
      .insert(estimates)
      .values({
        orgId: org.id,
        createdBy: user.id,
        title: deriveTitle(briefing),
        status: "clarifying",
        brief: briefing,
        answers: questions.map((question) => ({
          questionId: question.id,
          question: question.question,
          answer: question.defaultAnswer,
          why: question.why,
          defaultAnswer: question.defaultAnswer,
        })),
        messages: [
          { role: "user", content: briefing, createdAt: now.toISOString() },
          { role: "assistant", content: assistantIntro, createdAt: now.toISOString() },
        ],
      })
      .returning({ id: estimates.id });

    return Response.json({ id: created.id, questions }, { status: 201 });
  } catch (error) {
    return llmErrorResponse(error);
  }
}
