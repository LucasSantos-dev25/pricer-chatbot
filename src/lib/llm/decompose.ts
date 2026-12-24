import { generateObject } from "ai";
import { decomposeOutputSchema } from "../validations";
import { LlmError, normalizeLlmError } from "./errors";
import { getLanguageModel, LLM_TIMEOUT_MS } from "./models";
import { buildDecomposePrompt, DECOMPOSE_SYSTEM_PROMPT } from "./prompts";
import {
  DecompositionError,
  sanitizeDecomposition,
  type SanitizedDecomposition,
  type SanitizeSource,
} from "./sanitize";

export interface DecomposeBriefingInput {
  briefing: string;
  answers: Array<{ question: string; answer: string }>;
  roles: Array<{ id: string; name: string }>;
  catalog: Array<{ name: string; description: string; defaultHoursByRoleName: Array<{ roleName: string; hours: number }> }>;
  sources: SanitizeSource[];
}

/**
 * Etapa 2 do orquestrador: decomposição em entregáveis/horas (1 chamada de geração).
 * O LLM nunca devolve dinheiro; a saída é sanitizada antes de sair daqui.
 */
export async function decomposeBriefing(input: DecomposeBriefingInput): Promise<SanitizedDecomposition> {
  const prompt = buildDecomposePrompt(input);
  const roleIds = input.roles.map((role) => role.id);

  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const { object } = await generateObject({
        model: getLanguageModel(),
        schema: decomposeOutputSchema,
        system: DECOMPOSE_SYSTEM_PROMPT,
        prompt,
        maxRetries: 0,
        abortSignal: AbortSignal.timeout(LLM_TIMEOUT_MS),
      });
      return sanitizeDecomposition(object, { roleIds, sources: input.sources });
    } catch (error) {
      if (error instanceof DecompositionError) {
        lastError = new LlmError(
          "invalid_output",
          `A resposta do modelo não passou na validação: ${error.issues.slice(0, 3).join(" ")}`,
        );
        continue;
      }
      const normalized = normalizeLlmError(error);
      lastError = normalized;
      if (normalized.code !== "invalid_output") throw normalized;
    }
  }
  throw lastError instanceof LlmError ? lastError : normalizeLlmError(lastError);
}
