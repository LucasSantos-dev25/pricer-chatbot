import "dotenv/config";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";

/**
 * Recria o banco do zero: apaga os schemas public e drizzle, recria public,
 * roda todas as migrações (incluindo CREATE EXTENSION vector) e encerra.
 * Uso: pnpm db:reset && pnpm db:seed
 */
async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL não definido. Copie .env.example para .env e preencha.");
  }

  const pool = new Pool({ connectionString });
  try {
    console.log("[reset] apagando schemas public e drizzle…");
    await pool.query("DROP SCHEMA IF EXISTS drizzle CASCADE;");
    await pool.query("DROP SCHEMA IF EXISTS public CASCADE;");
    await pool.query("CREATE SCHEMA public;");

    console.log("[reset] aplicando migrações…");
    await migrate(drizzle(pool), { migrationsFolder: "drizzle" });
    console.log("[reset] banco limpo e migrado. Agora rode: pnpm db:seed");
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error("[reset] falhou:", error);
  process.exit(1);
});
