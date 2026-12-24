import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import type { McpContext, McpToolName } from "./context";
import { createMcpServer } from "./server";

/**
 * Cliente MCP em processo (InMemoryTransport). O orquestrador chama as tools
 * em ordem determinística; o LLM não escolhe tools.
 */
export class InProcessMcpClient {
  private constructor(
    private readonly client: Client,
    private readonly close: () => Promise<void>,
  ) {}

  static async connect(ctx: McpContext): Promise<InProcessMcpClient> {
    const server = createMcpServer(ctx);
    const client = new Client({ name: "pricer-orchestrator", version: "0.1.0" });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);

    return new InProcessMcpClient(client, async () => {
      await client.close().catch(() => undefined);
      await server.close().catch(() => undefined);
    });
  }

  async listToolNames(): Promise<string[]> {
    const result = await this.client.listTools();
    return result.tools.map((tool) => tool.name);
  }

  async callTool<T>(name: McpToolName, args: Record<string, unknown> = {}): Promise<T> {
    const result = await this.client.callTool({ name, arguments: args });
    const content = result.content as Array<{ type: string; text?: string }>;
    const text = content.find((item) => item.type === "text")?.text;
    if (!text) {
      throw new Error(`Tool MCP ${name} retornou resposta vazia.`);
    }

    let payload: (T & { error?: boolean; message?: string }) | null = null;
    try {
      payload = JSON.parse(text) as T & { error?: boolean; message?: string };
    } catch {
      payload = null;
    }

    if (result.isError || payload?.error) {
      throw new Error(payload?.message ?? text);
    }
    if (!payload) {
      throw new Error(`Tool MCP ${name} retornou resposta não-JSON.`);
    }
    return payload;
  }

  async disconnect(): Promise<void> {
    await this.close();
  }
}

/** Executa uma chamada única a uma tool MCP (abre e fecha o par em memória). */
export async function callMcpTool<T>(
  ctx: McpContext,
  name: McpToolName,
  args: Record<string, unknown> = {},
): Promise<T> {
  const client = await InProcessMcpClient.connect(ctx);
  try {
    return await client.callTool<T>(name, args);
  } finally {
    await client.disconnect();
  }
}
