import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { jsonError, llmErrorResponse, readJsonBody } from "@/lib/api";
import { getDb } from "@/lib/db";
import { knowledgeChunks, knowledgeDocuments } from "@/lib/db/schema";
import { hasGoogleKey } from "@/lib/llm/errors";
import { ingestDocument } from "@/lib/rag/ingest";
import { requireOrgApi } from "@/lib/session";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;

const createTextSchema = z.object({
  title: z.string().trim().min(2, "Informe um título.").max(160),
  kind: z.enum(["case", "proposal", "guide", "other"]).default("other"),
  content: z.string().trim().min(20, "O conteúdo precisa de pelo menos 20 caracteres.").max(100_000),
});

const ALLOWED_EXTENSIONS = [".md", ".markdown", ".txt"];

/** GET /api/knowledge — documentos da organização com contagem de chunks. */
export async function GET() {
  const auth = await requireOrgApi();
  if (!auth.ok) return auth.response;

  const db = getDb();
  const rows = await db
    .select({
      id: knowledgeDocuments.id,
      title: knowledgeDocuments.title,
      kind: knowledgeDocuments.kind,
      sourceType: knowledgeDocuments.sourceType,
      mime: knowledgeDocuments.mime,
      createdAt: knowledgeDocuments.createdAt,
      contentLength: sql<number>`length(${knowledgeDocuments.content})`,
      chunkCount: sql<number>`(select count(*)::int from ${knowledgeChunks} where ${knowledgeChunks.documentId} = ${knowledgeDocuments.id})`,
    })
    .from(knowledgeDocuments)
    .where(eq(knowledgeDocuments.orgId, auth.session.org.id))
    .orderBy(sql`${knowledgeDocuments.createdAt} desc`);

  return Response.json({ documents: rows });
}

/**
 * POST /api/knowledge — adiciona documento por texto colado (JSON) ou arquivo
 * .md/.txt (multipart, até 2 MB). Bloqueado no tenant demo.
 */
export async function POST(request: Request) {
  const auth = await requireOrgApi();
  if (!auth.ok) return auth.response;
  const { org, isDemo } = auth.session;

  if (isDemo) {
    return jsonError(403, "demo_readonly", "A base de conhecimento é somente leitura no modo demonstração.");
  }
  if (!hasGoogleKey()) {
    return jsonError(
      503,
      "missing_key",
      "Configure GOOGLE_GENERATIVE_AI_API_KEY para gerar embeddings e indexar documentos na busca semântica.",
    );
  }

  try {
    const contentType = request.headers.get("content-type") ?? "";
    let title: string;
    let kind: "case" | "proposal" | "guide" | "other";
    let content: string;
    let mime: string | null = "text/markdown";

    if (contentType.includes("multipart/form-data")) {
      const form = await request.formData();
      const file = form.get("file");
      const rawTitle = String(form.get("title") ?? "").trim();
      const rawKind = String(form.get("kind") ?? "other");
      kind = ["case", "proposal", "guide", "other"].includes(rawKind)
        ? (rawKind as "case" | "proposal" | "guide" | "other")
        : "other";

      if (!(file instanceof File)) {
        return jsonError(422, "validation", "Envie um arquivo .md ou .txt no campo 'file'.");
      }
      if (file.size > MAX_UPLOAD_BYTES) {
        return jsonError(413, "too_large", "O arquivo excede o limite de 2 MB.");
      }
      const lowerName = file.name.toLowerCase();
      if (!ALLOWED_EXTENSIONS.some((extension) => lowerName.endsWith(extension))) {
        return jsonError(415, "unsupported_type", "Somente arquivos .md e .txt são aceitos no MVP.");
      }
      content = (await file.text()).trim();
      title = rawTitle || file.name.replace(/\.(md|markdown|txt)$/i, "").slice(0, 160) || "Documento";
      mime = lowerName.endsWith(".txt") ? "text/plain" : "text/markdown";
    } else {
      const body = await readJsonBody(request);
      if (!body.ok) return body.response;
      const parsed = createTextSchema.safeParse(body.data);
      if (!parsed.success) {
        return jsonError(422, "validation", parsed.error.issues[0]?.message ?? "Dados inválidos.", {
          issues: parsed.error.issues.map((issue) => issue.message),
        });
      }
      title = parsed.data.title;
      kind = parsed.data.kind;
      content = parsed.data.content;
      mime = "text/markdown";
    }

    const result = await ingestDocument(getDb(), {
      orgId: org.id,
      title,
      kind,
      sourceType: contentType.includes("multipart/form-data") ? "upload" : "text",
      mime,
      content,
    });

    return Response.json({ ok: true, ...result }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && /pelo menos 20 caracteres|Não foi possível extrair/.test(error.message)) {
      return jsonError(422, "validation", error.message);
    }
    return llmErrorResponse(error);
  }
}

/** DELETE /api/knowledge?id=... — remove documento (chunks por cascade). */
export async function DELETE(request: Request) {
  const auth = await requireOrgApi();
  if (!auth.ok) return auth.response;
  const { org, isDemo } = auth.session;

  if (isDemo) {
    return jsonError(403, "demo_readonly", "A base de conhecimento é somente leitura no modo demonstração.");
  }

  const id = new URL(request.url).searchParams.get("id") ?? "";
  if (!z.string().uuid().safeParse(id).success) {
    return jsonError(404, "not_found", "Documento não encontrado.");
  }

  const deleted = await getDb()
    .delete(knowledgeDocuments)
    .where(and(eq(knowledgeDocuments.id, id), eq(knowledgeDocuments.orgId, org.id)))
    .returning({ id: knowledgeDocuments.id });

  if (deleted.length === 0) return jsonError(404, "not_found", "Documento não encontrado.");
  return Response.json({ ok: true });
}
