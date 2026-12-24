import { randomBytes, randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { jsonError, readJsonBody } from "@/lib/api";
import { getDb } from "@/lib/db";
import * as schema from "@/lib/db/schema";
import { hasGoogleKey } from "@/lib/llm/errors";
import { ingestDocument } from "@/lib/rag/ingest";
import { DEFAULT_DELIVERABLE_TEMPLATES, AURORA_KNOWLEDGE_DOCS } from "@/lib/seed/aurora";
import { getAuthSession } from "@/lib/session";
import { onboardingSchema } from "@/lib/validations";

export const runtime = "nodejs";
export const maxDuration = 60;

function slugify(value: string): string {
  const base = value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return `${base || "empresa"}-${randomBytes(3).toString("hex")}`;
}

/**
 * POST /api/onboarding
 * Cria a organização do usuário autenticado (1 org por usuário no MVP):
 * papéis (rate card), catálogo padrão de entregáveis e, opcionalmente,
 * 2 cases de exemplo na base de conhecimento.
 */
export async function POST(request: Request) {
  const session = await getAuthSession();
  if (!session) return jsonError(401, "unauthorized", "Faça login para continuar.");

  const db = getDb();
  const [existing] = await db
    .select({ orgId: schema.memberships.orgId })
    .from(schema.memberships)
    .where(eq(schema.memberships.userId, session.user.id))
    .limit(1);
  if (existing) {
    return jsonError(409, "already_onboarded", "Sua empresa já foi configurada.");
  }

  const body = await readJsonBody(request);
  if (!body.ok) return body.response;

  const parsed = onboardingSchema.safeParse(body.data);
  if (!parsed.success) {
    return jsonError(422, "validation", parsed.error.issues[0]?.message ?? "Dados inválidos.", {
      issues: parsed.error.issues.map((issue) => issue.message),
    });
  }
  const data = parsed.data;

  const orgId = randomUUID();
  const now = new Date();

  await db.transaction(async (tx) => {
    await tx.insert(schema.organizations).values({
      id: orgId,
      name: data.name,
      slug: slugify(data.name),
      brandColor: data.brandColor.toUpperCase(),
      isDemo: false,
      ...data.config,
      createdAt: now,
      updatedAt: now,
    });

    await tx.insert(schema.memberships).values({
      userId: session.user.id,
      orgId,
      role: "owner",
      createdAt: now,
    });

    const roleRows = await tx
      .insert(schema.roles)
      .values(
        data.roles.map((role, index) => ({
          orgId,
          name: role.name,
          costPerHourCents: role.costPerHourCents,
          defaultPeople: role.defaultPeople ?? 1,
          sortOrder: index,
        })),
      )
      .returning({ id: schema.roles.id });

    const roleIdByTemplateKey = new Map<string, string>();
    data.roles.forEach((role, index) => {
      if (role.templateKey) roleIdByTemplateKey.set(role.templateKey, roleRows[index].id);
    });

    await tx.insert(schema.deliverableTemplates).values(
      DEFAULT_DELIVERABLE_TEMPLATES.map((template, index) => ({
        orgId,
        name: template.name,
        description: template.description,
        defaultHours: Object.fromEntries(
          Object.entries(template.hoursByRoleKey)
            .map(([roleKey, hours]) => [roleIdByTemplateKey.get(roleKey), hours] as const)
            .filter((entry): entry is [string, number] => Boolean(entry[0])),
        ),
        sortOrder: index,
      })),
    );
  });

  // 2 cases de exemplo (opcional). Com chave de IA, já entram indexados.
  if (data.includeSampleKnowledge) {
    const samples = AURORA_KNOWLEDGE_DOCS.filter((doc) => doc.kind === "case").slice(0, 2);
    for (const sample of samples) {
      if (hasGoogleKey()) {
        try {
          await ingestDocument(db, {
            orgId,
            title: sample.title.replace("Cooperativa Aurora", data.name).replace("Logística Norte", "Cliente Exemplo"),
            kind: sample.kind,
            sourceType: "text",
            mime: "text/markdown",
            content: sample.content,
          });
          continue;
        } catch (error) {
          console.warn("[onboarding] falha ao indexar case de exemplo; salvando sem embeddings:", error);
        }
      }
      await db.insert(schema.knowledgeDocuments).values({
        orgId,
        title: sample.title,
        kind: sample.kind,
        sourceType: "text",
        mime: "text/markdown",
        content: sample.content,
      });
    }
  }

  return Response.json({ ok: true, orgId }, { status: 201 });
}
