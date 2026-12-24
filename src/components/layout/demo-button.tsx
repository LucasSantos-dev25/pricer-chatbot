"use client";

import { Loader2, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";

interface DemoButtonProps extends Omit<ButtonProps, "onClick" | "type"> {
  label?: string;
  redirectTo?: string;
}

/** Login de demonstração em 1 clique (sessão criada no servidor). */
export function DemoButton({ label = "Ver demonstração", redirectTo = "/dashboard", ...props }: DemoButtonProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);

  async function startDemo() {
    setLoading(true);
    try {
      const response = await fetch("/api/auth/demo", { method: "POST" });
      const data = (await response.json().catch(() => ({}))) as { message?: string };
      if (!response.ok) {
        throw new Error(data.message ?? "Não foi possível iniciar a demonstração.");
      }
      router.push(redirectTo);
      router.refresh();
    } catch (error) {
      toast(error instanceof Error ? error.message : "Não foi possível iniciar a demonstração.", "error");
      setLoading(false);
    }
  }

  return (
    <Button type="button" onClick={startDemo} disabled={loading || props.disabled} {...props}>
      {loading ? <Loader2 className="animate-spin" /> : <Sparkles />}
      {loading ? "Abrindo demonstração…" : label}
    </Button>
  );
}
