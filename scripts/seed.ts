import "dotenv/config";
import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { eq } from "drizzle-orm";
import { closeDb, getDb } from "../src/lib/db";
import * as schema from "../src/lib/db/schema";
import { calculateEstimate, type DeliverableInput, type Role } from "../src/lib/engine";
import {
  AURORA_BRAND_COLOR,
  AURORA_DEMO_NAME,
  AURORA_DEMO_SLUG,
  AURORA_KNOWLEDGE_DOCS,
  AURORA_SAMPLE_ESTIMATES,
  DEFAULT_DELIVERABLE_TEMPLATES,
  DEFAULT_PRICING_CONFIG,
  DEFAULT_ROLE_SEEDS,
} from "../src/lib/seed/aurora";

async function seed() {
  const db = getDb();
  const now = new Date();
  const demoEmail = (process.env.DEMO_EMAIL ?? "demo@pricer.local").trim().toLowerCase();
  const demoPassword = process.env.DEMO_PASSWORD ?? "demo-pricer-123";

  const summary = await db.transaction(async (tx) => {
    // Reset idempotente do tenant demo e do usuário demo.
    await tx.delete(schema.organizations).where(eq(schema.organizations.slug, AURORA_DEMO_SLUG));
    await tx.delete(schema.user).where(eq(schema.user.email, demoEmail));

    // Usuário demo com credencial compatível com Better Auth (e-mail/senha).
    const demoUserId = randomUUID();
    const passwordHash = await hashPassword(demoPassword);
    await tx.insert(schema.user).values({
      id: demoUserId,
      name: "Usuário Demo",
      email: demoEmail,
      emailVerified: true,
      createdAt: now,
      updatedAt: now,
    });
    await tx.insert(schema.account).values({
      id: randomUUID(),
      accountId: demoUserId,
      providerId: "credential",
      userId: demoUserId,
      password: passwordHash,
      createdAt: now,
      updatedAt: now,
    });

    // Organização demo.
    const [org] = await tx
      .insert(schema.organizations)
      .values({
        name: AURORA_DEMO_NAME,
        slug: AURORA_DEMO_SLUG,
        brandColor: AURORA_BRAND_COLOR,
        isDemo: true,
        ...DEFAULT_PRICING_CONFIG,
      })
      .returning();

    await tx.insert(schema.memberships).values({
      userId: demoUserId,
      orgId: org.id,
      role: "owner",
    });

    // Papéis padrão.
    const roleRows = await tx
      .insert(schema.roles)
      .values(
        DEFAULT_ROLE_SEEDS.map((role, index) => ({
          orgId: org.id,
          name: role.name,
          costPerHourCents: role.costPerHourCents,
          defaultPeople: role.defaultPeople,
          sortOrder: index,
        })),
      )
      .returning();

    const roleIdByKey = new Map<string, string>();
    DEFAULT_ROLE_SEEDS.forEach((seedRole, index) => {
      roleIdByKey.set(seedRole.key, roleRows[index].id);
    });

    const engineRoles: Role[] = DEFAULT_ROLE_SEEDS.map((seedRole) => ({
      id: roleIdByKey.get(seedRole.key)!,
      name: seedRole.name,
      costPerHourCents: seedRole.costPerHourCents,
    }));

    // Catálogo de entregáveis.
    await tx.insert(schema.deliverableTemplates).values(
      DEFAULT_DELIVERABLE_TEMPLATES.map((template, index) => ({
        orgId: org.id,
        name: template.name,
        description: template.description,
        defaultHours: Object.fromEntries(
          Object.entries(template.hoursByRoleKey).map(([roleKey, hours]) => [roleIdByKey.get(roleKey)!, hours]),
        ),
        sortOrder: index,
      })),
    );

    const templateByName = new Map(DEFAULT_DELIVERABLE_TEMPLATES.map((template) => [template.name, template]));

    // Base de conhecimento (documentos; chunks/embeddings são gerados na etapa de RAG).
    const docRows = await tx
      .insert(schema.knowledgeDocuments)
      .values(
        AURORA_KNOWLEDGE_DOCS.map((doc) => ({
          orgId: org.id,
          title: doc.title,
          kind: doc.kind,
          sourceType: "seed" as const,
          mime: "text/markdown",
          content: doc.content,
        })),
      )
      .returning();

    const docByTitle = new Map(docRows.map((doc) => [doc.title, doc]));

    // Estimativas de exemplo, com totais calculados pelo motor (nunca hardcoded).
    let estimateCount = 0;
    for (const sample of AURORA_SAMPLE_ESTIMATES) {
      const deliverables: DeliverableInput[] = sample.deliverables.map((item, index) => {
        const template = templateByName.get(item.templateName);
        return {
          id: `d${index + 1}`,
          name: item.templateName,
          description: template?.description ?? item.templateName,
          complexity: item.complexity,
          hoursByRole: Object.fromEntries(
            Object.entries(item.hoursByRoleKey).map(([roleKey, hours]) => [roleIdByKey.get(roleKey)!, hours]),
          ),
        };
      });

      const team = sample.team.map((member) => ({
        roleId: roleIdByKey.get(member.roleKey)!,
        people: member.people,
      }));

      const result = calculateEstimate({
        config: DEFAULT_PRICING_CONFIG,
        roles: engineRoles,
        deliverables,
        team,
      });

      const storedDeliverables: schema.StoredDeliverable[] = deliverables.map((deliverable) => ({
        id: deliverable.id!,
        name: deliverable.name,
        description: deliverable.description ?? "",
        complexity: deliverable.complexity ?? "medium",
        hoursByRole: deliverable.hoursByRole,
      }));

      const sources: schema.StoredSource[] = sample.sourceTitles
        .map((title) => docByTitle.get(title))
        .filter((doc): doc is NonNullable<typeof doc> => Boolean(doc))
        .map((doc) => ({
          documentId: doc.id,
          chunkId: null,
          title: doc.title,
          excerpt: doc.content.replace(/[#*`]/g, "").replace(/\s+/g, " ").trim().slice(0, 220) + "…",
        }));

      const createdAt = new Date(sample.createdAt);
      const finalizedAt = new Date(sample.finalizedAt);

      await tx.insert(schema.estimates).values({
        orgId: org.id,
        createdBy: demoUserId,
        title: sample.title,
        clientName: sample.clientName,
        summary: sample.summary,
        status: "final",
        brief: sample.brief,
        answers: [],
        messages: [
          { role: "user", content: sample.brief, createdAt: createdAt.toISOString() },
          { role: "assistant", content: sample.summary, createdAt: finalizedAt.toISOString() },
        ],
        team,
        deliverables: storedDeliverables,
        assumptions: sample.assumptions,
        exclusions: sample.exclusions,
        risks: sample.risks,
        sources,
        snapshot: { config: DEFAULT_PRICING_CONFIG, roles: engineRoles },
        totals: result,
        createdAt,
        updatedAt: finalizedAt,
        finalizedAt,
      });
      estimateCount += 1;
    }

    return {
      orgId: org.id,
      demoEmail,
      roles: roleRows.length,
      templates: DEFAULT_DELIVERABLE_TEMPLATES.length,
      documents: docRows.length,
      estimates: estimateCount,
    };
  });

  console.log("Seed concluído:");
  console.log(`- Organização demo: ${AURORA_DEMO_NAME} (${summary.orgId})`);
  console.log(`- Usuário demo: ${summary.demoEmail} (senha via DEMO_PASSWORD)`);
  console.log(`- Papéis: ${summary.roles} · Templates: ${summary.templates} · Documentos: ${summary.documents}`);
  console.log(`- Estimativas de exemplo: ${summary.estimates}`);
}

seed()
  .catch((error) => {
    console.error("Falha no seed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closeDb();
  });
