import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { OnboardingWizard } from "@/components/onboarding/onboarding-wizard";
import { getAuthSession, getOrgSession } from "@/lib/session";

export const metadata: Metadata = { title: "Configuração inicial" };
export const dynamic = "force-dynamic";

export default async function OnboardingPage() {
  const session = await getAuthSession();
  if (!session) redirect("/login");

  const orgSession = await getOrgSession();
  if (orgSession) redirect("/dashboard");

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-10">
      <OnboardingWizard userName={session.user.name} />
    </div>
  );
}
