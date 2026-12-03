import Link from "next/link";
import type { ReactNode } from "react";
import AppNav from "./AppNav";
import UserMenu from "./UserMenu";

export default function AppHeader({
  email = null,
  actions = null,
}: {
  email?: string | null;
  actions?: ReactNode;
}) {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-paper/90 backdrop-blur">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2.5 sm:px-6">
        <Link href="/" className="flex min-w-0 items-center gap-2.5">
          <span
            aria-hidden
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-pine-line bg-pine-soft text-lg"
          >
            🗓️
          </span>
          <span className="min-w-0">
            <span className="block text-[10px] font-extrabold uppercase tracking-[0.2em] text-muted">
              Jadwalin
            </span>
            <span className="block font-display text-[16px] font-extrabold leading-tight">
              Jadwal mingguan
            </span>
          </span>
        </Link>

        <div className="ms-auto flex flex-wrap items-center gap-2">
          {actions}
          {email && <UserMenu email={email} />}
        </div>
      </div>

      <div className="border-t border-line/70">
        <div className="mx-auto max-w-[1440px] px-3 py-1.5 sm:px-6">
          <AppNav />
        </div>
      </div>
    </header>
  );
}
