import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { jsonError } from "@/lib/api";
import { getDb } from "@/lib/db";
import * as schema from "@/lib/db/schema";
import { renderEstimatePdf } from "@/lib/pdf/estimate-document";
import { requireOrgApi } from "@/lib/session";

export const runtime = "nodejs";
export const maxDuration = 60;

const idSchema = z.string().uuid();

function slugifyFilename(value: string): string {
  return (
    value
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .toLowerCase()
      .slice(0, 60) || "estimativa"
  );
}

/** GET /api/estimates/:id/pdf — gera o PDF na hora com a identidade da organização. */
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireOrgApi();
  if (!auth.ok) return auth.response;
  const { org } = auth.session;

  const { id } = await context.params;
  if (!idSchema.safeParse(id).success) return jsonError(404, "not_found", "Estimativa não encontrada.");

  const [estimate] = await getDb()
    .select()
    .from(schema.estimates)
    .where(and(eq(schema.estimates.id, id), eq(schema.estimates.orgId, org.id)))
    .limit(1);

  if (!estimate) return jsonError(404, "not_found", "Estimativa não encontrada.");
  if (!estimate.totals) {
    return jsonError(409, "not_ready", "Gere a estimativa antes de baixar o PDF.");
  }

  try {
    const buffer = await renderEstimatePdf({
      org: { name: org.name, brandColor: org.brandColor },
      estimate: {
        id: estimate.id,
        title: estimate.title,
        clientName: estimate.clientName,
        summary: estimate.summary,
        status: estimate.status,
        createdAt: estimate.createdAt,
        finalizedAt: estimate.finalizedAt,
        deliverables: estimate.deliverables,
        assumptions: estimate.assumptions,
        exclusions: estimate.exclusions,
        risks: estimate.risks,
        sources: estimate.sources,
        totals: estimate.totals,
        snapshot: estimate.snapshot,
      },
    });

    const filename = `${slugifyFilename(estimate.title)}-estimativa.pdf`;
    return new Response(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("[pdf] falha ao gerar PDF:", error);
    return jsonError(500, "pdf_error", "Não foi possível gerar o PDF agora. Tente novamente.");
  }
}
