import { asc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import { AppShell } from "@/components/layout/app-shell";
import { SettingsForm, type SettingsRole } from "@/components/settings/settings-form";
import { getDb } from "@/lib/db";
import { roles as rolesTable } from "@/lib/db/schema";
import { requireOrg } from "@/lib/session";

export const metadata: Metadata = { title: "Configurações" };
export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const session = await requireOrg();
  const { org, isDemo } = session;
  const db = getDb();

  const roleRows = await db
    .select()
    .from(rolesTable)
    .where(eq(rolesTable.orgId, org.id))
    .orderBy(asc(rolesTable.sortOrder), asc(rolesTable.createdAt));

  const roles: SettingsRole[] = roleRows.map((role) => ({
    id: role.id,
    name: role.name,
    costPerHourCents: role.costPerHourCents,
    defaultPeople: role.defaultPeople,
  }));

  return (
    <AppShell session={session}>
      <div className="mb-6">
        <p className="text-sm text-slate-500">{org.name}</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">Configurações</h1>
        <p className="mt-1 text-sm text-slate-600">
          Rate card e regras de precificação usados pelo motor determinístico em novas estimativas.
        </p>
      </div>

      <div className="space-y-6">
        <SettingsForm
          disabled={isDemo}
          org={{
            name: org.name,
            brandColor: org.brandColor,
            overheadBp: org.overheadBp,
            taxBp: org.taxBp,
            marginBp: org.marginBp,
            contingencyBp: org.contingencyBp,
            sprintWeeks: org.sprintWeeks,
            hoursPerWeekPerPerson: org.hoursPerWeekPerPerson,
          }}
          roles={roles}
        />

        <div className="rounded-xl border border-slate-200 bg-white p-5 text-sm leading-relaxed text-slate-600">
          <h2 className="font-semibold text-slate-900">Privacidade e limites do MVP</h2>
          <p className="mt-1.5">
            Os dados da sua organização são isolados por sessão e nunca compartilhados entre tenants. As chamadas de
            IA usarão o free tier do Google AI Studio — em produção com dados reais de clientes, prefira um provedor
            com garantias contratuais adequadas à LGPD. Saiba mais na{" "}
            <a href="/privacidade" className="font-medium text-indigo-600 underline">
              nota de privacidade
            </a>
            .
          </p>
        </div>
      </div>
    </AppShell>
  );
}
