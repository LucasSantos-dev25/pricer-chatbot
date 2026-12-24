import { FileQuestion } from "lucide-react";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <div className="max-w-md rounded-xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500">
          <FileQuestion className="size-6" />
        </span>
        <h1 className="mt-4 text-xl font-bold text-slate-900">Página ou estimativa não encontrada</h1>
        <p className="mt-2 text-sm text-slate-600">
          O endereço pode estar incorreto ou o item não pertence à sua organização.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link href="/dashboard" className={cn(buttonVariants({ variant: "primary" }))}>
            Ir para o dashboard
          </Link>
          <Link href="/" className={cn(buttonVariants({ variant: "outline" }))}>
            Início
          </Link>
        </div>
      </div>
    </div>
  );
}
