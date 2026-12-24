import { and, count, eq, gte } from "drizzle-orm";
import type { Database } from "./db";
import { estimates } from "./db/schema";

export interface RateLimitResult {
  allowed: boolean;
  message?: string;
}

const WINDOW_MS = 10 * 60 * 1000;
const MAX_GENERATIONS_PER_WINDOW = 3;
const DEMO_HOURLY_CAP = 30;

/**
 * Rate limit de produto baseado em contagem no banco:
 * - usuário: até 3 estimativas criadas em 10 minutos;
 * - tenant demo: teto global de 30 por hora (protege a cota gratuita do LLM).
 */
export async function checkGenerationRateLimit(
  db: Database,
  params: { orgId: string; userId: string; isDemo: boolean },
): Promise<RateLimitResult> {
  const now = Date.now();

  const [userCount] = await db
    .select({ value: count() })
    .from(estimates)
    .where(
      and(
        eq(estimates.orgId, params.orgId),
        eq(estimates.createdBy, params.userId),
        gte(estimates.createdAt, new Date(now - WINDOW_MS)),
      ),
    );

  if ((userCount?.value ?? 0) >= MAX_GENERATIONS_PER_WINDOW) {
    return {
      allowed: false,
      message: "Você atingiu o limite de 3 estimativas em 10 minutos. Aguarde um pouco para continuar.",
    };
  }

  if (params.isDemo) {
    const [demoCount] = await db
      .select({ value: count() })
      .from(estimates)
      .where(and(eq(estimates.orgId, params.orgId), gte(estimates.createdAt, new Date(now - 60 * 60 * 1000))));

    if ((demoCount?.value ?? 0) >= DEMO_HOURLY_CAP) {
      return {
        allowed: false,
        message: "O modo demonstração atingiu o limite de gerações desta hora. Tente novamente mais tarde.",
      };
    }
  }

  return { allowed: true };
}
