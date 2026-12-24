"use client";

import { Loader2, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";

export function DeleteEstimateButton({
  estimateId,
  title,
  redirectTo,
  variant = "ghost",
}: {
  estimateId: string;
  title: string;
  redirectTo?: string;
  variant?: "ghost" | "outline" | "destructive";
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);

  async function handleDelete() {
    if (!window.confirm(`Apagar a estimativa "${title}"? Essa ação não pode ser desfeita.`)) return;
    setLoading(true);
    try {
      const response = await fetch(`/api/estimates/${estimateId}`, { method: "DELETE" });
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { message?: string };
        throw new Error(data.message ?? "Não foi possível apagar a estimativa.");
      }
      toast("Estimativa apagada.", "success");
      if (redirectTo) {
        router.push(redirectTo);
      }
      router.refresh();
    } catch (error) {
      toast(error instanceof Error ? error.message : "Não foi possível apagar a estimativa.", "error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Button
      variant={variant}
      size="sm"
      onClick={handleDelete}
      disabled={loading}
      title="Apagar estimativa"
      aria-label={`Apagar estimativa ${title}`}
    >
      {loading ? <Loader2 className="animate-spin" /> : <Trash2 />}
      {variant !== "ghost" ? "Excluir" : null}
    </Button>
  );
}
