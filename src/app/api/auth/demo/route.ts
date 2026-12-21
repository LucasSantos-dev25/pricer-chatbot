import { NextResponse } from "next/server";
import { getAuth } from "@/lib/auth";

export const runtime = "nodejs";

/**
 * Login de demonstração em 1 clique: autentica o usuário demo (criado pelo seed)
 * no servidor e devolve os cookies de sessão. A senha nunca vai para o cliente.
 */
export async function POST() {
  const email = (process.env.DEMO_EMAIL ?? "demo@pricer.local").trim().toLowerCase();
  const password = process.env.DEMO_PASSWORD ?? "demo-pricer-123";

  try {
    const result = await getAuth().api.signInEmail({
      body: { email, password },
      returnHeaders: true,
    });

    const response = NextResponse.json({
      ok: true,
      user: { name: result.response.user.name, email: result.response.user.email },
    });

    const setCookies = result.headers.getSetCookie?.() ?? [];
    for (const cookie of setCookies) {
      response.headers.append("set-cookie", cookie);
    }
    return response;
  } catch (error) {
    console.error("[auth/demo] falha ao autenticar usuário demo:", error);
    return NextResponse.json(
      {
        error: "demo_unavailable",
        message:
          "A demonstração ainda não está disponível. Rode `pnpm db:seed` para criar o tenant demo ou crie uma conta gratuita.",
      },
      { status: 503 },
    );
  }
}
