import { FlaskConical } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { NavLinks } from "@/components/layout/nav-links";
import { SignOutButton } from "@/components/layout/sign-out-button";
import type { OrgSession } from "@/lib/session";
import { initials } from "@/lib/utils";

export function BrandMark({ name, color = "#4F46E5", size = "md" }: { name: string; color?: string; size?: "sm" | "md" }) {
  return (
    <span
      className={
        size === "sm"
          ? "flex h-8 w-8 items-center justify-center rounded-lg text-xs font-bold text-white"
          : "flex h-9 w-9 items-center justify-center rounded-lg text-sm font-bold text-white"
      }
      style={{ backgroundColor: color }}
      aria-hidden
    >
      {initials(name)}
    </span>
  );
}

export function AppShell({ session, children }: { session: OrgSession; children: ReactNode }) {
  const { org, user, isDemo } = session;

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <header className="no-print sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Link href="/dashboard" className="flex min-w-0 items-center gap-2">
              <BrandMark name={org.name} color={org.brandColor} size="sm" />
              <span className="hidden truncate text-sm font-semibold text-slate-900 md:block">{org.name}</span>
            </Link>
            <span className="hidden h-5 w-px bg-slate-200 md:block" />
            <NavLinks />
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden max-w-44 truncate text-xs text-slate-500 lg:block" title={user.email}>
              {user.email}
            </span>
            <SignOutButton />
          </div>
        </div>
        {isDemo ? (
          <div className="border-t border-amber-200 bg-amber-50 px-4 py-1.5 text-center text-xs text-amber-900">
            <FlaskConical className="mr-1 inline size-3.5 align-[-2px]" />
            <strong>Modo demonstração</strong> — tenant fictício Aurora Software Studio. Configurações e base de
            conhecimento são somente leitura. Não cole dados reais ou sensíveis.
          </div>
        ) : null}
      </header>
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8">{children}</main>
    </div>
  );
}
