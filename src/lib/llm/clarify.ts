import { generateObject } from "ai";
import { clarifyOutputSchema, type ClarifyOutput } from "../validations";
import { LlmError, normalizeLlmError } from "./errors";
import { getLanguageModel, LLM_TIMEOUT_MS } from "./models";
import { buildClarifyPrompt, CLARIFY_SYSTEM_PROMPT } from "./prompts";

export interface ClarifyQuestion {
  id: string;
  question: string;
  why: string;
  defaultAnswer: string;
}

function normalizeQuestions(output: ClarifyOutput): ClarifyQuestion[] {
  const seen = new Set<string>();
  const questions: ClarifyQuestion[] = [];

  for (const item of output.questions.slice(0, 4)) {
    const question = item.question.trim();
    if (question.length < 8) continue;
    let id = item.id.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "");
    if (!id || seen.has(id)) id = `q${questions.length + 1}`;
    seen.add(id);
    questions.push({
      id,
      question,
      why: item.why.trim(),
      defaultAnswer: item.defaultAnswer.trim() || "Não informado — usar premissa padrão.",
    });
  }
  return questions;
}

/**
 * Etapa 1 do orquestrador: até 4 perguntas de clarificação (1 chamada de geração).
 */
export async function clarifyBriefing(briefing: string): Promise<ClarifyQuestion[]> {
  const trimmed = briefing.trim();
  if (trimmed.length < 20) {
    throw new LlmError("invalid_output", "Descreva o projeto com pelo menos 20 caracteres para gerar a estimativa.", {
      retryable: false,
    });
  }

  const system = CLARIFY_SYSTEM_PROMPT;
  const prompt = buildClarifyPrompt(trimmed.slice(0, 12_000));

  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const { object } = await generateObject({
        model: getLanguageModel(),
        schema: clarifyOutputSchema,
        system,
        prompt,
        maxRetries: 0,
        abortSignal: AbortSignal.timeout(LLM_TIMEOUT_MS),
      });
      return normalizeQuestions(object);
    } catch (error) {
      lastError = normalizeLlmError(error);
      const normalized = lastError as LlmError;
      // Só tenta de novo em saída inválida; quota/timeout/auth sobem direto.
      if (normalized.code !== "invalid_output") throw normalized;
    }
  }
  throw lastError instanceof LlmError ? lastError : normalizeLlmError(lastError);
}
