import { asc, eq, sql } from "drizzle-orm";
import type { Metadata } from "next";
import { AppShell } from "@/components/layout/app-shell";
import { KnowledgeManager, type KnowledgeDocRow } from "@/components/settings/knowledge-manager";
import { SettingsForm, type SettingsRole } from "@/components/settings/settings-form";
import { getDb } from "@/lib/db";
import { knowledgeChunks, knowledgeDocuments, roles as rolesTable } from "@/lib/db/schema";
import { hasGoogleKey } from "@/lib/llm/errors";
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

  const docs = await db
    .select({
      id: knowledgeDocuments.id,
      title: knowledgeDocuments.title,
      kind: knowledgeDocuments.kind,
      sourceType: knowledgeDocuments.sourceType,
      createdAt: knowledgeDocuments.createdAt,
      contentLength: sql<number>`length(${knowledgeDocuments.content})`,
      chunkCount: sql<number>`(select count(*)::int from ${knowledgeChunks} where ${knowledgeChunks.documentId} = ${knowledgeDocuments.id})`,
    })
    .from(knowledgeDocuments)
    .where(eq(knowledgeDocuments.orgId, org.id))
    .orderBy(sql`${knowledgeDocuments.createdAt} desc`);

  const documents: KnowledgeDocRow[] = docs.map((doc) => ({
    id: doc.id,
    title: doc.title,
    kind: doc.kind,
    sourceType: doc.sourceType,
    chunkCount: Number(doc.chunkCount ?? 0),
    contentLength: Number(doc.contentLength ?? 0),
    createdAt: doc.createdAt.toISOString(),
  }));

  return (
    <AppShell session={session}>
      <div className="mb-6">
        <p className="text-sm text-slate-500">{org.name}</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">Configurações</h1>
        <p className="mt-1 text-sm text-slate-600">
          Rate card, regras de precificação e base de conhecimento usada pelo RAG.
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

        <KnowledgeManager disabled={isDemo} llmConfigured={hasGoogleKey()} documents={documents} />

        <div className="rounded-xl border border-slate-200 bg-white p-5 text-sm leading-relaxed text-slate-600">
          <h2 className="font-semibold text-slate-900">Privacidade e limites do MVP</h2>
          <p className="mt-1.5">
            Os dados da sua organização são isolados por sessão e nunca compartilhados entre tenants. As chamadas de IA
            usam o free tier do Google AI Studio — em produção com dados reais de clientes, prefira um provedor com
            garantias contratuais adequadas à LGPD. Você pode excluir estimativas pelo dashboard e documentos acima.
            Saiba mais na{" "}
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
