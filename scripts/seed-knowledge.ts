import "dotenv/config";
import { count, eq } from "drizzle-orm";
import { closeDb, getDb } from "../src/lib/db";
import { knowledgeChunks, knowledgeDocuments, organizations } from "../src/lib/db/schema";
import { hasGoogleKey } from "../src/lib/llm/errors";
import { ingestDocument } from "../src/lib/rag/ingest";
import { AURORA_DEMO_SLUG, AURORA_KNOWLEDGE_DOCS } from "../src/lib/seed/aurora";

/**
 * Reingestão idempotente da base de conhecimento do tenant demo:
 * apaga documentos/chunks da Aurora e recria com embeddings atuais.
 */
async function main() {
  if (!hasGoogleKey()) {
    console.warn(
      "GOOGLE_GENERATIVE_AI_API_KEY ausente: seed de conhecimento ignorado (documentos já ficam disponíveis via db:seed, mas a busca semântica exige embeddings).",
    );
    return;
  }

  const db = getDb();
  const [org] = await db
    .select({ id: organizations.id, name: organizations.name })
    .from(organizations)
    .where(eq(organizations.slug, AURORA_DEMO_SLUG))
    .limit(1);

  if (!org) {
    throw new Error(`Organização demo (${AURORA_DEMO_SLUG}) não encontrada. Rode pnpm db:seed antes.`);
  }

  // Idempotência: remove documentos antigos (chunks caem por cascade).
  await db.delete(knowledgeDocuments).where(eq(knowledgeDocuments.orgId, org.id));

  let totalChunks = 0;
  for (const doc of AURORA_KNOWLEDGE_DOCS) {
    const result = await ingestDocument(db, {
      orgId: org.id,
      title: doc.title,
      kind: doc.kind,
      sourceType: "seed",
      mime: "text/markdown",
      content: doc.content,
    });
    totalChunks += result.chunks;
    console.log(`- ${doc.title}: ${result.chunks} chunk(s)`);
  }

  const [row] = await db
    .select({ count: count() })
    .from(knowledgeChunks)
    .where(eq(knowledgeChunks.orgId, org.id));

  console.log(
    `Base de conhecimento da ${org.name} reindexada: ${AURORA_KNOWLEDGE_DOCS.length} documentos, ${totalChunks} chunks (total no banco: ${row?.count ?? 0}).`,
  );
}

main()
  .catch((error) => {
    console.error("Falha no seed de conhecimento:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closeDb();
  });
