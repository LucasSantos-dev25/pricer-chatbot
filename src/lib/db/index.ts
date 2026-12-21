import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

export type Database = NodePgDatabase<typeof schema>;

const globalForDb = globalThis as unknown as {
  pricerPool?: Pool;
  pricerDb?: Database;
};

/**
 * Retorna o client Drizzle (singleton por processo). A conexão é criada de forma
 * preguiçosa para que o import não quebre em build sem DATABASE_URL.
 */
export function getDb(): Database {
  if (!globalForDb.pricerDb) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error("DATABASE_URL não configurada. Copie .env.example para .env.");
    }
    globalForDb.pricerPool = new Pool({ connectionString, max: 5 });
    globalForDb.pricerDb = drizzle(globalForDb.pricerPool, { schema });
  }
  return globalForDb.pricerDb;
}

export async function closeDb(): Promise<void> {
  if (globalForDb.pricerPool) {
    await globalForDb.pricerPool.end();
    globalForDb.pricerPool = undefined;
    globalForDb.pricerDb = undefined;
  }
}

export * as schema from "./schema";
