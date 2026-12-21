export function jsonError(status: number, error: string, message: string, extra?: Record<string, unknown>) {
  return Response.json({ error, message, ...extra }, { status });
}

export async function readJsonBody(request: Request): Promise<{ ok: true; data: unknown } | { ok: false; response: Response }> {
  try {
    const data: unknown = await request.json();
    return { ok: true, data };
  } catch {
    return { ok: false, response: jsonError(400, "invalid_json", "Corpo da requisição não é um JSON válido.") };
  }
}
