import { createGoogleGenerativeAI } from "@ai-sdk/google";
import type { EmbeddingModel, LanguageModel } from "ai";
import { assertLlmConfigured, LlmError, normalizeLlmError } from "./errors";

export const DEFAULT_LLM_MODEL = "gemini-2.5-flash-lite";
export const DEFAULT_EMBEDDING_MODEL = "gemini-embedding-001";
export const DEFAULT_EMBEDDING_DIM = 768;

export function getLlmModelId(): string {
  return process.env.LLM_MODEL?.trim() || DEFAULT_LLM_MODEL;
}

export function getEmbeddingModelId(): string {
  return process.env.EMBEDDING_MODEL?.trim() || DEFAULT_EMBEDDING_MODEL;
}

export function getEmbeddingDim(): number {
  const raw = Number(process.env.EMBEDDING_DIM);
  return Number.isInteger(raw) && raw > 0 ? raw : DEFAULT_EMBEDDING_DIM;
}

/** Timeout padrão por chamada de geração/embedding (ms). */
export const LLM_TIMEOUT_MS = 45_000;

let cachedGoogle: ReturnType<typeof createGoogleGenerativeAI> | null = null;
let cachedKey: string | null = null;

function getGoogleProvider() {
  assertLlmConfigured();
  const apiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY!.trim();
  if (!cachedGoogle || cachedKey !== apiKey) {
    cachedGoogle = createGoogleGenerativeAI({ apiKey });
    cachedKey = apiKey;
  }
  return cachedGoogle;
}

export function getLanguageModel(): LanguageModel {
  return getGoogleProvider()(getLlmModelId());
}

export function getEmbeddingModel(): EmbeddingModel {
  return getGoogleProvider().textEmbeddingModel(getEmbeddingModelId());
}

export type EmbeddingTaskType = "RETRIEVAL_DOCUMENT" | "RETRIEVAL_QUERY";

/**
 * Gera embeddings para uma lista de textos com dimensão configurável.
 * Lança LlmError normalizado em falhas.
 */
export async function embedTexts(values: string[], taskType: EmbeddingTaskType): Promise<number[][]> {
  if (values.length === 0) return [];
  const { embedMany } = await import("ai");
  try {
    const { embeddings } = await embedMany({
      model: getEmbeddingModel(),
      values,
      maxRetries: 1,
      abortSignal: AbortSignal.timeout(LLM_TIMEOUT_MS),
      providerOptions: {
        google: {
          outputDimensionality: getEmbeddingDim(),
          taskType,
        },
      },
    });
    return embeddings;
  } catch (error) {
    throw normalizeLlmError(error);
  }
}

export async function embedQuery(text: string): Promise<number[]> {
  const [embedding] = await embedTexts([text], "RETRIEVAL_QUERY");
  if (!embedding || embedding.length === 0) {
    throw new LlmError("provider", "O provedor retornou um embedding vazio.");
  }
  return embedding;
}
