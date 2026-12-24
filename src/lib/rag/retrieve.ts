import { and, eq, isNotNull, sql } from "drizzle-orm";
import type { Database } from "../db";
import { knowledgeChunks, knowledgeDocuments } from "../db/schema";
import { embedQuery } from "../llm/models";

export const DEFAULT_RETRIEVAL_LIMIT = 5;
/** Score mínimo de similaridade cosseno para considerar um trecho relevante. */
export const MIN_RELEVANCE_SCORE = 0.35;

export interface RetrievedChunk {
  chunkId: string;
  documentId: string;
  title: string;
  kind: string;
  content: string;
  /** Similaridade cosseno (1 = idêntico). */
  score: number;
}

/**
 * Busca os trechos mais similares da organização via pgvector (distância cosseno).
 * Sempre filtra por orgId — nunca há consulta cross-tenant.
 */
export async function retrieveChunks(
  db: Database,
  orgId: string,
  query: string,
  options: { limit?: number; minScore?: number } = {},
): Promise<RetrievedChunk[]> {
  const limit = Math.min(Math.max(options.limit ?? DEFAULT_RETRIEVAL_LIMIT, 1), 10);
  const minScore = options.minScore ?? MIN_RELEVANCE_SCORE;
  const trimmed = query.trim();
  if (trimmed.length < 3) return [];

  const embedding = await embedQuery(trimmed.slice(0, 4_000));
  const vectorLiteral = JSON.stringify(embedding);
  const distance = sql<number>`(${knowledgeChunks.embedding} <=> ${vectorLiteral}::vector)`;

  const rows = await db
    .select({
      chunkId: knowledgeChunks.id,
      documentId: knowledgeChunks.documentId,
      content: knowledgeChunks.content,
      title: knowledgeDocuments.title,
      kind: knowledgeDocuments.kind,
      distance,
    })
    .from(knowledgeChunks)
    .innerJoin(knowledgeDocuments, eq(knowledgeChunks.documentId, knowledgeDocuments.id))
    .where(
      and(
        eq(knowledgeChunks.orgId, orgId),
        eq(knowledgeDocuments.orgId, orgId),
        isNotNull(knowledgeChunks.embedding),
      ),
    )
    .orderBy(distance)
    .limit(limit);

  return rows
    .map((row) => ({
      chunkId: row.chunkId,
      documentId: row.documentId,
      title: row.title,
      kind: row.kind,
      content: row.content,
      score: Math.round((1 - Number(row.distance)) * 10_000) / 10_000,
    }))
    .filter((row) => Number.isFinite(row.score) && row.score >= minScore);
}
