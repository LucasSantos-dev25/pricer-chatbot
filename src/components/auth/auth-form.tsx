"use client";

import { Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { DemoButton } from "@/components/layout/demo-button";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/field";
import { authClient } from "@/lib/auth-client";

function translateAuthError(message: string | undefined): string {
  const raw = message ?? "";
  if (/invalid email or password/i.test(raw)) return "E-mail ou senha inválidos.";
  if (/user already exists|already exists/i.test(raw)) return "Já existe uma conta com este e-mail. Faça login.";
  if (/password too short/i.test(raw)) return "A senha precisa de pelo menos 8 caracteres.";
  if (/invalid email/i.test(raw)) return "Informe um e-mail válido.";
  return raw || "Não foi possível concluir a operação. Tente novamente.";
}

export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const isRegister = mode === "register";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setLoading(true);

    try {
      if (isRegister) {
        const result = await authClient.signUp.email({
          name: name.trim(),
          email: email.trim().toLowerCase(),
          password,
        });
        if (result.error) {
          setError(translateAuthError(result.error.message));
          return;
        }
        router.push("/onboarding");
        router.refresh();
      } else {
        const result = await authClient.signIn.email({
          email: email.trim().toLowerCase(),
          password,
        });
        if (result.error) {
          setError(translateAuthError(result.error.message));
          return;
        }
        router.push("/dashboard");
        router.refresh();
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Erro inesperado. Tente novamente.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="w-full max-w-md">
      <div className="mb-8 text-center">
        <Link href="/" className="mb-6 inline-flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-sm font-bold text-white">
            P
          </span>
          <span className="font-semibold text-slate-900">Pricer Chatbot</span>
        </Link>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          {isRegister ? "Crie sua conta gratuita" : "Entrar na sua conta"}
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          {isRegister
            ? "Configure sua software house em 3 passos e gere a primeira estimativa."
            : "Acesse suas estimativas, rate card e base de conhecimento."}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        {isRegister ? (
          <div>
            <Label htmlFor="name">Seu nome</Label>
            <Input
              id="name"
              name="name"
              autoComplete="name"
              required
              minLength={2}
              placeholder="Maria Silva"
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </div>
        ) : null}
        <div>
          <Label htmlFor="email">E-mail</Label>
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            placeholder="voce@empresa.com.br"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </div>
        <div>
          <Label htmlFor="password">Senha</Label>
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete={isRegister ? "new-password" : "current-password"}
            required
            minLength={isRegister ? 8 : 1}
            placeholder={isRegister ? "Mínimo de 8 caracteres" : "Sua senha"}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </div>

        {error ? (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 ring-1 ring-red-200">
            {error}
          </p>
        ) : null}

        <Button type="submit" variant="primary" className="w-full" disabled={loading}>
          {loading ? <Loader2 className="animate-spin" /> : null}
          {loading ? "Aguarde…" : isRegister ? "Criar conta" : "Entrar"}
        </Button>

        <div className="flex items-center gap-3 py-1 text-xs text-slate-400">
          <span className="h-px flex-1 bg-slate-200" />
          ou
          <span className="h-px flex-1 bg-slate-200" />
        </div>

        <DemoButton variant="outline" className="w-full" label="Ver demonstração sem cadastro" />

        <p className="text-center text-sm text-slate-600">
          {isRegister ? (
            <>
              Já tem conta?{" "}
              <Link href="/login" className="font-medium text-indigo-600 hover:underline">
                Entrar
              </Link>
            </>
          ) : (
            <>
              Ainda não tem conta?{" "}
              <Link href="/register" className="font-medium text-indigo-600 hover:underline">
                Criar conta gratuita
              </Link>
            </>
          )}
        </p>
      </form>

      <p className="mt-6 text-center text-xs leading-relaxed text-slate-400">
        Ao criar uma conta você concorda com o tratamento dos dados descrito na{" "}
        <Link href="/privacidade" className="underline hover:text-slate-600">
          nota de privacidade
        </Link>
        . Não use dados reais sensíveis no modo demonstração.
      </p>
    </div>
  );
}
