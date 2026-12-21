import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { jsonError, readJsonBody } from "@/lib/api";
import { getDb } from "@/lib/db";
import { organizations, roles } from "@/lib/db/schema";
import { requireOrgApi } from "@/lib/session";
import { pricingConfigSchema } from "@/lib/validations";

export const runtime = "nodejs";

const settingsSchema = z.object({
  name: z.string().trim().min(2, "Informe o nome da empresa.").max(80),
  brandColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use uma cor hexadecimal no formato #RRGGBB."),
  config: pricingConfigSchema,
  roles: z
    .array(
      z.object({
        id: z.string().uuid(),
        name: z.string().trim().min(1).max(60),
        costPerHourCents: z.number().int().positive().max(100_000_000),
        defaultPeople: z.number().min(0).max(50),
      }),
    )
    .min(1)
    .max(20),
});

/** PATCH /api/settings — atualiza nome, cor, configuração de precificação e rate card. */
export async function PATCH(request: Request) {
  const auth = await requireOrgApi();
  if (!auth.ok) return auth.response;
  const { org, isDemo } = auth.session;

  if (isDemo) {
    return jsonError(403, "demo_readonly", "As configurações são somente leitura no modo demonstração.");
  }

  const body = await readJsonBody(request);
  if (!body.ok) return body.response;

  const parsed = settingsSchema.safeParse(body.data);
  if (!parsed.success) {
    return jsonError(422, "validation", parsed.error.issues[0]?.message ?? "Dados inválidos.", {
      issues: parsed.error.issues.map((issue) => issue.message),
    });
  }

  const db = getDb();
  const data = parsed.data;
  const existing = await db
    .select({ id: roles.id })
    .from(roles)
    .where(eq(roles.orgId, org.id));
  const existingIds = new Set(existing.map((row) => row.id));

  if (data.roles.some((role) => !existingIds.has(role.id))) {
    return jsonError(422, "validation", "Um ou mais papéis não pertencem à sua organização.");
  }

  await db.transaction(async (tx) => {
    await tx
      .update(organizations)
      .set({
        name: data.name,
        brandColor: data.brandColor.toUpperCase(),
        overheadBp: data.config.overheadBp,
        taxBp: data.config.taxBp,
        marginBp: data.config.marginBp,
        contingencyBp: data.config.contingencyBp,
        sprintWeeks: data.config.sprintWeeks,
        hoursPerWeekPerPerson: data.config.hoursPerWeekPerPerson,
        updatedAt: new Date(),
      })
      .where(eq(organizations.id, org.id));

    for (const role of data.roles) {
      await tx
        .update(roles)
        .set({
          name: role.name,
          costPerHourCents: role.costPerHourCents,
          defaultPeople: role.defaultPeople,
        })
        .where(and(eq(roles.id, role.id), eq(roles.orgId, org.id)));
    }
  });

  return Response.json({ ok: true });
}
