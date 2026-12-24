export type LlmErrorCode = "missing_key" | "quota" | "timeout" | "invalid_output" | "provider";

export class LlmError extends Error {
  readonly code: LlmErrorCode;
  readonly retryable: boolean;

  constructor(code: LlmErrorCode, message: string, options?: { retryable?: boolean; cause?: unknown }) {
    super(message, options?.cause ? { cause: options.cause } : undefined);
    this.name = "LlmError";
    this.code = code;
    this.retryable = options?.retryable ?? (code === "quota" || code === "timeout" || code === "provider");
  }
}

export function hasGoogleKey(): boolean {
  return Boolean(process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim());
}

export function assertLlmConfigured(): void {
  if (!hasGoogleKey()) {
    throw new LlmError(
      "missing_key",
      "A chave GOOGLE_GENERATIVE_AI_API_KEY não está configurada. Adicione-a ao .env (gratuita no Google AI Studio).",
      { retryable: false },
    );
  }
}

/** Traduz erros do provider (429, timeout, parse) em LlmError amigável. */
export function normalizeLlmError(error: unknown): LlmError {
  if (error instanceof LlmError) return error;

  const raw = error as { statusCode?: number; status?: number; message?: string; name?: string; code?: string } | null;
  const status = raw?.statusCode ?? raw?.status;
  const message = raw?.message ?? String(error);

  if (status === 429 || /quota|rate.?limit|resource_exhausted|too many requests/i.test(message)) {
    return new LlmError(
      "quota",
      "Limite gratuito do provedor de IA atingido. Aguarde alguns minutos e tente novamente.",
      { cause: error },
    );
  }
  if (raw?.name === "AbortError" || raw?.name === "TimeoutError" || /timeout|timed out|aborted/i.test(message)) {
    return new LlmError("timeout", "O provedor de IA demorou demais para responder. Tente novamente.", {
      cause: error,
    });
  }
  if (raw?.name === "AI_NoObjectGeneratedError" || /no object generated|invalid json|failed to parse/i.test(message)) {
    return new LlmError(
      "invalid_output",
      "O modelo retornou uma resposta fora do formato esperado. Tente novamente.",
      { cause: error },
    );
  }
  if (status === 401 || status === 403 || /api key|permission|unauthenticated/i.test(message)) {
    return new LlmError(
      "provider",
      "Não foi possível autenticar com o provedor de IA. Verifique GOOGLE_GENERATIVE_AI_API_KEY.",
      { cause: error, retryable: false },
    );
  }
  return new LlmError("provider", "Erro ao consultar o provedor de IA. Tente novamente em instantes.", {
    cause: error,
  });
}
