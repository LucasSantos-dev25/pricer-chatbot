import { and, eq } from "drizzle-orm";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { EstimateWorkspace } from "@/components/estimate/estimate-workspace";
import { AppShell } from "@/components/layout/app-shell";
import { getDb } from "@/lib/db";
import { estimates } from "@/lib/db/schema";
import { createDbMcpContext } from "@/lib/mcp/db-context";
import { requireOrg } from "@/lib/session";

export const metadata: Metadata = { title: "Painel da estimativa" };
export const dynamic = "force-dynamic";

export default async function EstimatePage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireOrg();
  const { id } = await params;

  if (!z.string().uuid().safeParse(id).success) notFound();

  const [estimate] = await getDb()
    .select()
    .from(estimates)
    .where(and(eq(estimates.id, id), eq(estimates.orgId, session.org.id)))
    .limit(1);

  // 404 também para estimativas de outra organização (não vaza existência).
  if (!estimate) notFound();

  // Rascunho ainda sem totais: retoma no chat de clarificação.
  if (!estimate.totals || estimate.status === "clarifying" || estimate.status === "generating") {
    redirect(`/estimates/new?draft=${estimate.id}`);
  }

  let snapshot = estimate.snapshot;
  if (!snapshot) {
    const pricing = await createDbMcpContext(session.org.id).getPricingConfig();
    snapshot = { config: pricing.config, roles: pricing.roles };
  }

  return (
    <AppShell session={session}>
      <EstimateWorkspace
        estimate={{
          id: estimate.id,
          title: estimate.title,
          clientName: estimate.clientName,
          status: estimate.status,
          summary: estimate.summary,
          deliverables: estimate.deliverables,
          team: estimate.team,
          assumptions: estimate.assumptions,
          exclusions: estimate.exclusions,
          risks: estimate.risks,
          sources: estimate.sources,
          totals: estimate.totals,
          createdAt: estimate.createdAt.toISOString(),
          finalizedAt: estimate.finalizedAt ? estimate.finalizedAt.toISOString() : null,
        }}
        pricing={snapshot}
        org={{
          id: session.org.id,
          name: session.org.name,
          brandColor: session.org.brandColor,
          isDemo: session.isDemo,
        }}
      />
    </AppShell>
  );
}
