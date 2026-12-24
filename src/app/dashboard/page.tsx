import { Clock, FileText, PlusCircle, Sparkles, Wallet } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { DeleteEstimateButton } from "@/components/estimate/delete-estimate-button";
import { AppShell } from "@/components/layout/app-shell";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { desc, eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { estimates, type EstimateStatus } from "@/lib/db/schema";
import { formatBRL, formatDate, formatHours } from "@/lib/format";
import { requireOrg } from "@/lib/session";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Dashboard" };
export const dynamic = "force-dynamic";

const STATUS_META: Record<EstimateStatus, { label: string; variant: BadgeProps["variant"] }> = {
  clarifying: { label: "Em clarificação", variant: "warning" },
  generating: { label: "Gerando", variant: "warning" },
  review: { label: "Em revisão", variant: "brand" },
  final: { label: "Finalizada", variant: "success" },
};

export default async function DashboardPage() {
  const session = await requireOrg();
  const { org, user } = session;

  const rows = await getDb()
    .select({
      id: estimates.id,
      title: estimates.title,
      clientName: estimates.clientName,
      status: estimates.status,
      totals: estimates.totals,
      createdAt: estimates.createdAt,
      updatedAt: estimates.updatedAt,
    })
    .from(estimates)
    .where(eq(estimates.orgId, org.id))
    .orderBy(desc(estimates.updatedAt));

  const priced = rows.filter((row) => row.totals?.totals);
  const ticketCents = priced.length
    ? Math.round(priced.reduce((sum, row) => sum + row.totals!.totals.priceCents, 0) / priced.length)
    : 0;
  const totalAdjustedHours = priced.reduce((sum, row) => sum + row.totals!.totals.adjustedHours, 0);
  const firstName = user.name.split(" ")[0];

  return (
    <AppShell session={session}>
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm text-slate-500">{org.name}</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">Olá, {firstName}</h1>
          <p className="mt-1 text-sm text-slate-600">
            {session.isDemo
              ? "Explore as estimativas de exemplo da Aurora ou crie uma nova a partir de um briefing."
              : "Acompanhe suas estimativas ou crie uma nova a partir de um briefing."}
          </p>
        </div>
        <Link href="/estimates/new" className={cn(buttonVariants({ variant: "primary", size: "md" }))}>
          <PlusCircle /> Nova estimativa
        </Link>
      </div>

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="flex items-center gap-4 pt-5">
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
              <FileText className="size-5" />
            </span>
            <div>
              <p className="text-xs font-medium tracking-wide text-slate-500 uppercase">Estimativas</p>
              <p className="text-2xl font-bold text-slate-900">{rows.length}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-4 pt-5">
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <Wallet className="size-5" />
            </span>
            <div>
              <p className="text-xs font-medium tracking-wide text-slate-500 uppercase">Ticket médio</p>
              <p className="text-2xl font-bold text-slate-900">{priced.length ? formatBRL(ticketCents) : "—"}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-4 pt-5">
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
              <Clock className="size-5" />
            </span>
            <div>
              <p className="text-xs font-medium tracking-wide text-slate-500 uppercase">Horas estimadas (ajust.)</p>
              <p className="text-2xl font-bold text-slate-900">{priced.length ? formatHours(totalAdjustedHours) : "—"}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle>Suas estimativas</CardTitle>
          {session.isDemo ? (
            <Badge variant="brand">
              <Sparkles className="mr-1 size-3" /> Tenant demo com 2 exemplos finalizados
            </Badge>
          ) : null}
        </CardHeader>
        <CardContent>
          {rows.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 px-6 py-14 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-indigo-100 text-indigo-600">
                <Sparkles className="size-6" />
              </span>
              <h3 className="mt-4 text-base font-semibold text-slate-900">Nenhuma estimativa ainda</h3>
              <p className="mt-1 max-w-md text-sm text-slate-600">
                Crie sua primeira estimativa: cole o briefing de um projeto, responda até 4 perguntas e receba preço,
                prazo, premissas e fontes em um painel editável.
              </p>
              <Link href="/estimates/new" className={cn(buttonVariants({ variant: "primary" }), "mt-5")}>
                <PlusCircle /> Criar primeira estimativa
              </Link>
            </div>
          ) : (
            <div className="thin-scroll -mx-5 overflow-x-auto px-5">
              <table className="w-full min-w-[860px] text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-xs tracking-wide text-slate-500 uppercase">
                    <th className="py-2 pr-4 font-medium">Estimativa</th>
                    <th className="py-2 pr-4 font-medium">Status</th>
                    <th className="py-2 pr-4 text-right font-medium">Preço recomendado</th>
                    <th className="py-2 pr-4 font-medium">Faixa</th>
                    <th className="py-2 pr-4 font-medium">Prazo</th>
                    <th className="py-2 pr-4 font-medium">Atualizada</th>
                    <th className="py-2 text-right font-medium">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((row) => {
                    const status = STATUS_META[row.status];
                    const totals = row.totals;
                    return (
                      <tr key={row.id} className="align-middle">
                        <td className="py-3 pr-4">
                          <p className="font-medium text-slate-900">{row.title}</p>
                          <p className="text-xs text-slate-500">{row.clientName || "Cliente não informado"}</p>
                        </td>
                        <td className="py-3 pr-4">
                          <Badge variant={status.variant}>{status.label}</Badge>
                        </td>
                        <td className="py-3 pr-4 text-right font-semibold text-slate-900">
                          {totals ? formatBRL(totals.totals.priceCents) : "—"}
                        </td>
                        <td className="py-3 pr-4 text-xs whitespace-nowrap text-slate-600">
                          {totals
                            ? `${formatBRL(totals.totals.priceLowCents)} – ${formatBRL(totals.totals.priceHighCents)}`
                            : "—"}
                        </td>
                        <td className="py-3 pr-4 text-xs whitespace-nowrap text-slate-600">
                          {totals
                            ? `${totals.schedule.sprints} sprints · ${totals.schedule.weeks} sem.`
                            : "—"}
                        </td>
                        <td className="py-3 pr-4 text-xs whitespace-nowrap text-slate-500">
                          {formatDate(row.updatedAt)}
                        </td>
                        <td className="py-3">
                          <div className="flex items-center justify-end gap-1">
                            {totals ? (
                              <>
                                <Link
                                  href={`/estimates/${row.id}`}
                                  className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
                                >
                                  Abrir
                                </Link>
                                <a
                                  href={`/api/estimates/${row.id}/pdf`}
                                  className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}
                                  title="Baixar PDF"
                                >
                                  PDF
                                </a>
                              </>
                            ) : (
                              <Link
                                href={`/estimates/new?draft=${row.id}`}
                                className={cn(buttonVariants({ variant: "primary", size: "sm" }))}
                              >
                                Continuar
                              </Link>
                            )}
                            <DeleteEstimateButton estimateId={row.id} title={row.title} />
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </AppShell>
  );
}
