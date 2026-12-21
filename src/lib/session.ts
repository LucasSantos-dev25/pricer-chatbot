import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAuth } from "./auth";
import { getDb } from "./db";
import { memberships, organizations, type MembershipRole } from "./db/schema";

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  image?: string | null;
}

export interface SessionOrg {
  id: string;
  name: string;
  slug: string;
  currency: string;
  brandColor: string;
  overheadBp: number;
  taxBp: number;
  marginBp: number;
  contingencyBp: number;
  sprintWeeks: number;
  hoursPerWeekPerPerson: number;
  isDemo: boolean;
}

export interface OrgSession {
  user: SessionUser;
  org: SessionOrg;
  membershipRole: MembershipRole;
  isDemo: boolean;
}

export interface AuthSession {
  user: SessionUser;
}

/** Sessão + organização do usuário (ou null se não autenticado / sem org). */
export async function getOrgSession(): Promise<OrgSession | null> {
  const auth = getAuth();
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) return null;

  const db = getDb();
  const [row] = await db
    .select({ org: organizations, role: memberships.role })
    .from(memberships)
    .innerJoin(organizations, eq(memberships.orgId, organizations.id))
    .where(eq(memberships.userId, session.user.id))
    .limit(1);

  if (!row) return null;

  return {
    user: {
      id: session.user.id,
      name: session.user.name,
      email: session.user.email,
      image: session.user.image ?? null,
    },
    org: {
      id: row.org.id,
      name: row.org.name,
      slug: row.org.slug,
      currency: row.org.currency,
      brandColor: row.org.brandColor,
      overheadBp: row.org.overheadBp,
      taxBp: row.org.taxBp,
      marginBp: row.org.marginBp,
      contingencyBp: row.org.contingencyBp,
      sprintWeeks: row.org.sprintWeeks,
      hoursPerWeekPerPerson: row.org.hoursPerWeekPerPerson,
      isDemo: row.org.isDemo,
    },
    membershipRole: row.role,
    isDemo: row.org.isDemo,
  };
}

/** Sessão apenas (sem exigir organização). */
export async function getAuthSession(): Promise<AuthSession | null> {
  const auth = getAuth();
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) return null;
  return {
    user: {
      id: session.user.id,
      name: session.user.name,
      email: session.user.email,
      image: session.user.image ?? null,
    },
  };
}

/** Para páginas protegidas: exige login e organização; redireciona se faltar. */
export async function requireOrg(): Promise<OrgSession> {
  const session = await getAuthSession();
  if (!session) redirect("/login");
  const orgSession = await getOrgSession();
  if (!orgSession) redirect("/onboarding");
  return orgSession;
}

/** Para route handlers: 401 se sem sessão, 403 se sem organização. */
export async function requireOrgApi(): Promise<
  { ok: true; session: OrgSession } | { ok: false; response: Response }
> {
  const session = await getAuthSession();
  if (!session) {
    return { ok: false, response: Response.json({ error: "unauthorized", message: "Faça login para continuar." }, { status: 401 }) };
  }
  const orgSession = await getOrgSession();
  if (!orgSession) {
    return {
      ok: false,
      response: Response.json(
        { error: "onboarding_required", message: "Conclua o onboarding da sua empresa para continuar." },
        { status: 403 },
      ),
    };
  }
  return { ok: true, session: orgSession };
}
