import { eq } from "drizzle-orm";
import type { Database } from "../db";
import { knowledgeChunks, knowledgeDocuments, type KnowledgeKind, type KnowledgeSourceType } from "../db/schema";
import { embedTexts, getEmbeddingDim } from "../llm/models";
import { chunkText, type ChunkOptions } from "./chunk";

export interface IngestDocumentInput {
  orgId: string;
  title: string;
  kind: KnowledgeKind;
  sourceType: KnowledgeSourceType;
  mime?: string | null;
  content: string;
  chunkOptions?: ChunkOptions;
}

export interface IngestResult {
  documentId: string;
  chunks: number;
  embedded: boolean;
}

/**
 * Ingere um documento na base de conhecimento da organização:
 * extrai texto → chunking → embeddings → salva documento + chunks.
 * A escrita e o embedding são da org informada (nunca do cliente).
 */
export async function ingestDocument(db: Database, input: IngestDocumentInput): Promise<IngestResult> {
  const content = input.content.trim();
  if (content.length < 20) {
    throw new Error("O documento precisa de pelo menos 20 caracteres.");
  }

  const chunks = chunkText(content, input.chunkOptions);
  if (chunks.length === 0) {
    throw new Error("Não foi possível extrair trechos do documento.");
  }

  const embeddings = await embedTexts(
    chunks.map((chunk) => chunk.content),
    "RETRIEVAL_DOCUMENT",
  );
  const expectedDim = getEmbeddingDim();
  if (embeddings.length !== chunks.length || embeddings.some((embedding) => embedding.length !== expectedDim)) {
    throw new Error(
      `Dimensão de embedding inesperada (esperado ${expectedDim}). Ajuste EMBEDDING_DIM e a coluna vector juntos.`,
    );
  }

  return db.transaction(async (tx) => {
    const [document] = await tx
      .insert(knowledgeDocuments)
      .values({
        orgId: input.orgId,
        title: input.title.trim().slice(0, 200),
        kind: input.kind,
        sourceType: input.sourceType,
        mime: input.mime ?? "text/markdown",
        content,
      })
      .returning({ id: knowledgeDocuments.id });

    await tx.insert(knowledgeChunks).values(
      chunks.map((chunk, index) => ({
        orgId: input.orgId,
        documentId: document.id,
        chunkIndex: chunk.index,
        content: chunk.content,
        embedding: embeddings[index],
        metadata: { section: chunk.section },
      })),
    );

    return { documentId: document.id, chunks: chunks.length, embedded: true };
  });
}

export async function deleteDocument(db: Database, orgId: string, documentId: string): Promise<boolean> {
  const deleted = await db
    .delete(knowledgeDocuments)
    .where(eq(knowledgeDocuments.id, documentId))
    .returning({ id: knowledgeDocuments.id, orgId: knowledgeDocuments.orgId });
  return deleted.some((row) => row.orgId === orgId);
}
