import "dotenv/config";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { eq } from "drizzle-orm";
import { closeDb, getDb } from "../src/lib/db";
import { organizations } from "../src/lib/db/schema";
import { createDbMcpContext } from "../src/lib/mcp/db-context";
import { createMcpServer } from "../src/lib/mcp/server";
import { AURORA_DEMO_SLUG } from "../src/lib/seed/aurora";

/**
 * Servidor MCP via stdio (MCP Inspector / Claude Desktop).
 * O tenant é fixado pela conexão: MCP_ORG_ID (uuid) ou MCP_ORG_SLUG
 * (default: "aurora-demo"). Nenhuma tool aceita orgId como parâmetro.
 */
async function main() {
  let orgId = process.env.MCP_ORG_ID?.trim();

  if (!orgId) {
    const slug = process.env.MCP_ORG_SLUG?.trim() || AURORA_DEMO_SLUG;
    const [org] = await getDb()
      .select({ id: organizations.id })
      .from(organizations)
      .where(eq(organizations.slug, slug))
      .limit(1);
    if (!org) {
      throw new Error(
        `Organização não encontrada para slug "${slug}". Defina MCP_ORG_ID ou rode pnpm db:seed para criar o tenant demo.`,
      );
    }
    orgId = org.id;
  }

  const server = createMcpServer(createDbMcpContext(orgId));
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error(`[pricer-mcp] servidor stdio conectado (org ${orgId}).`);
}

main().catch(async (error) => {
  console.error("[pricer-mcp] falha ao iniciar:", error);
  await closeDb().catch(() => undefined);
  process.exit(1);
});
