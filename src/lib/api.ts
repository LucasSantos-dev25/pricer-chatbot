import { LlmError } from "./llm/errors";

export function jsonError(status: number, error: string, message: string, extra?: Record<string, unknown>) {
  return Response.json({ error, message, ...extra }, { status });
}

export function llmErrorResponse(error: unknown): Response {
  if (error instanceof LlmError) {
    const statusByCode: Record<LlmError["code"], number> = {
      missing_key: 503,
      quota: 429,
      timeout: 504,
      invalid_output: 422,
      provider: 502,
    };
    return Response.json(
      { error: error.code, message: error.message, retryable: error.retryable },
      { status: statusByCode[error.code] },
    );
  }
  console.error("[api] erro inesperado:", error);
  return jsonError(500, "internal", "Erro interno inesperado. Tente novamente.");
}

export async function readJsonBody(request: Request): Promise<{ ok: true; data: unknown } | { ok: false; response: Response }> {
  try {
    const data: unknown = await request.json();
    return { ok: true, data };
  } catch {
    return { ok: false, response: jsonError(400, "invalid_json", "Corpo da requisição não é um JSON válido.") };
  }
}
