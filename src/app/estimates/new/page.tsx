import { and, eq } from "drizzle-orm";
import type { Metadata } from "next";
import { z } from "zod";
import { NewEstimateChat, type ResumeDraft } from "@/components/chat/new-estimate-chat";
import { AppShell } from "@/components/layout/app-shell";
import { getDb } from "@/lib/db";
import { estimates } from "@/lib/db/schema";
import { requireOrg } from "@/lib/session";

export const metadata: Metadata = { title: "Nova estimativa" };
export const dynamic = "force-dynamic";

export default async function NewEstimatePage({
  searchParams,
}: {
  searchParams: Promise<{ draft?: string }>;
}) {
  const session = await requireOrg();
  const { draft: draftId } = await searchParams;

  let draft: ResumeDraft | null = null;
  if (draftId && z.string().uuid().safeParse(draftId).success) {
    const [row] = await getDb()
      .select({
        id: estimates.id,
        brief: estimates.brief,
        status: estimates.status,
        answers: estimates.answers,
      })
      .from(estimates)
      .where(and(eq(estimates.id, draftId), eq(estimates.orgId, session.org.id)))
      .limit(1);

    if (row && (row.status === "clarifying" || row.status === "generating")) {
      draft = {
        id: row.id,
        brief: row.brief,
        questions: row.answers.map((item) => ({
          id: item.questionId,
          question: item.question,
          why: item.why ?? "",
          defaultAnswer: item.defaultAnswer ?? item.answer,
          answer: item.answer,
        })),
      };
    }
  }

  return (
    <AppShell session={session}>
      <NewEstimateChat draft={draft} isDemo={session.isDemo} />
    </AppShell>
  );
}
