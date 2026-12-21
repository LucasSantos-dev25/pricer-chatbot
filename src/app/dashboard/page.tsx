import type { Metadata } from "next";
import { AppShell } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatPercentFromBp } from "@/lib/format";
import { requireOrg } from "@/lib/session";

export const metadata: Metadata = { title: "Dashboard" };
export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const session = await requireOrg();
  const { org, user, isDemo } = session;
  const firstName = user.name.split(" ")[0];

  const config = [
    { label: "Overhead", value: formatPercentFromBp(org.overheadBp) },
    { label: "Impostos", value: formatPercentFromBp(org.taxBp) },
    { label: "Margem", value: formatPercentFromBp(org.marginBp) },
    { label: "Contingência", value: formatPercentFromBp(org.contingencyBp) },
    { label: "Sprint", value: `${org.sprintWeeks} ${org.sprintWeeks > 1 ? "semanas" : "semana"}` },
    { label: "Capacidade", value: `${org.hoursPerWeekPerPerson} h/semana por pessoa` },
  ];

  return (
    <AppShell session={session}>
      <div className="mb-6">
        <p className="text-sm text-slate-500">{org.name}</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">Olá, {firstName}</h1>
        <p className="mt-1 text-sm text-slate-600">
          Sua conta está pronta. A criação de estimativas por chat e o painel de revisão chegam nas próximas etapas.
        </p>
      </div>

      <Card>
        <CardHeader className="flex-row items-start justify-between gap-3">
          <div>
            <CardTitle>Configuração de precificação</CardTitle>
            <CardDescription>
              Regras da sua empresa que o motor determinístico vai aplicar em cada estimativa.
            </CardDescription>
          </div>
          {isDemo ? <Badge variant="warning">Tenant demo</Badge> : <Badge variant="brand">Sua empresa</Badge>}
        </CardHeader>
        <CardContent>
          <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {config.map((item) => (
              <div key={item.label} className="rounded-lg border border-slate-200 bg-slate-50/60 px-4 py-3">
                <dt className="text-xs font-medium tracking-wide text-slate-500 uppercase">{item.label}</dt>
                <dd className="mt-1 text-lg font-semibold text-slate-900">{item.value}</dd>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>
    </AppShell>
  );
}
