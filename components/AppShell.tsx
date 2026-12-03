"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import UserMenu from "./UserMenu";
import NavIcon, { type NavIconName } from "./NavIcon";
import { usePlanner } from "@/lib/store";
import { CATEGORY_META } from "@/lib/types";
import { DAYS, fmtRange } from "@/lib/time";
import { formatDue, todayISO } from "@/lib/tasks";

const WORKSPACE_NAV: { href: string; label: string; icon: NavIconName }[] = [
  { href: "/", label: "Dashboard", icon: "dashboard" },
  { href: "/schedule", label: "Jadwal", icon: "calendar" },
  { href: "/tasks", label: "Tasks", icon: "tasks" },
  { href: "/insight", label: "Insight", icon: "insight" },
];

const ACCOUNT_NAV: { href: string; label: string; icon: NavIconName }[] = [
  { href: "/settings", label: "Pengaturan", icon: "settings" },
];

export default function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { events, tasks, userEmail } = usePlanner();
  const [aiInfo, setAiInfo] = useState<{ ai: boolean; model?: string } | null>(
    null,
  );
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    fetch("/api/recommend")
      .then((response) => response.json())
      .then((data: { ai?: boolean; model?: string }) =>
        setAiInfo({ ai: Boolean(data.ai), model: data.model }),
      )
      .catch(() => setAiInfo({ ai: false }));
  }, []);

  useEffect(() => {
    setSearchOpen(false);
  }, [pathname]);

  const searchResults = useMemo(() => {
    const value = query.trim().toLowerCase();
    if (value.length < 2) return { events: [], tasks: [] };
    return {
      events: events
        .filter((event) => event.title.toLowerCase().includes(value))
        .slice(0, 5),
      tasks: tasks
        .filter((task) => task.title.toLowerCase().includes(value))
        .slice(0, 3),
    };
  }, [events, tasks, query]);

  const hasQuery = query.trim().length >= 2;
  const hasResults =
    searchResults.events.length > 0 || searchResults.tasks.length > 0;

  function openEvent(id: string) {
    setQuery("");
    setSearchOpen(false);
    if (pathname.startsWith("/schedule")) {
      window.dispatchEvent(
        new CustomEvent("jadwalin:open-event", { detail: id }),
      );
    } else {
      router.push(`/schedule?event=${encodeURIComponent(id)}`);
    }
  }

  function openTask() {
    setQuery("");
    setSearchOpen(false);
    router.push("/tasks");
  }

  function navLinks(items: typeof WORKSPACE_NAV, mobile = false) {
    return items.map((item) => {
      const active =
        item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
      return (
        <Link
          key={item.href}
          href={item.href}
          aria-current={active ? "page" : undefined}
          className={
            mobile
              ? `flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-[12px] font-medium transition-colors ${
                  active
                    ? "bg-primary-soft text-primary"
                    : "text-ink-soft hover:bg-surface"
                }`
              : `flex h-9 items-center gap-2.5 rounded-[10px] px-2.5 text-[13px] font-medium transition-colors ${
                  active
                    ? "bg-primary-soft text-primary"
                    : "text-ink-soft hover:bg-surface"
                }`
          }
        >
          <span aria-hidden className="text-[14px]">
            <NavIcon name={item.icon} />
          </span>
          {item.label}
        </Link>
      );
    });
  }

  return (
    <div className="h-screen overflow-hidden bg-[#f3f3f3] lg:p-4">
      <div className="mx-auto flex h-full w-full max-w-[1600px] overflow-hidden border-line bg-surface lg:rounded-2xl lg:border">
        <aside className="hidden w-56 shrink-0 flex-col border-r border-line bg-sidebar lg:flex">
          <div className="flex h-14 items-center gap-2.5 border-b border-line px-4">
            <span className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-primary text-white">
              <NavIcon name="calendar" className="h-4 w-4" />
            </span>
            <span className="font-display text-[15px] font-semibold">
              Jadwalin
            </span>
          </div>

          <nav className="flex-1 overflow-y-auto p-3">
            <p className="px-2 pb-1.5 text-[11px] font-medium text-muted">
              Workspace
            </p>
            <div className="space-y-0.5">{navLinks(WORKSPACE_NAV)}</div>

            <p className="px-2 pb-1.5 pt-5 text-[11px] font-medium text-muted">
              Akun
            </p>
            <div className="space-y-0.5">{navLinks(ACCOUNT_NAV)}</div>
          </nav>

          <div className="border-t border-line p-3">
            <p className="text-[10px] font-medium uppercase tracking-[0.12em] text-muted">
              Akun
            </p>
            <p className="mt-1 truncate text-[11px] font-medium text-ink-soft">
              {userEmail || "Belum login"}
            </p>
          </div>
        </aside>

        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <header className="flex h-14 shrink-0 items-center gap-3 border-b border-line bg-surface px-3 sm:px-4">
            <Link href="/" className="flex items-center gap-2 lg:hidden">
              <span className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-primary text-white">
                <NavIcon name="calendar" className="h-4 w-4" />
              </span>
              <span className="font-display text-[14px] font-semibold">
                Jadwalin
              </span>
            </Link>

            <div className="relative hidden min-w-0 flex-1 sm:block sm:max-w-[420px]">
              <span
                aria-hidden
                className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-[13px] text-muted"
              >
                ⌕
              </span>
              <input
                type="search"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setSearchOpen(true);
                }}
                onFocus={() => setSearchOpen(true)}
                onBlur={() => window.setTimeout(() => setSearchOpen(false), 140)}
                onKeyDown={(event) => {
                  if (event.key === "Escape") setSearchOpen(false);
                  if (event.key === "Enter" && searchResults.events[0]) {
                    openEvent(searchResults.events[0].id);
                  }
                }}
                placeholder="Search anything..."
                aria-label="Cari acara atau task"
                className="h-9 w-full rounded-full border border-line bg-sidebar pe-3 ps-9 text-[12.5px] font-medium text-ink outline-none transition-colors placeholder:text-muted focus:border-primary focus:bg-surface"
              />

              {searchOpen && hasQuery && (
                <div className="absolute inset-x-0 top-11 z-50 overflow-hidden rounded-xl border border-line bg-surface shadow-lg">
                  {!hasResults ? (
                    <div className="px-4 py-4 text-[12px] font-medium text-muted">
                      Tidak ada hasil untuk “{query.trim()}”. Coba kata kunci
                      lain.
                    </div>
                  ) : (
                    <div className="max-h-[340px] overflow-y-auto py-1">
                      {searchResults.events.length > 0 && (
                        <>
                          <p className="px-3 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wide text-muted">
                            Jadwal
                          </p>
                          {searchResults.events.map((event) => {
                            const meta = CATEGORY_META[event.category];
                            return (
                              <button
                                key={event.id}
                                type="button"
                                onMouseDown={(pointerEvent) => {
                                  pointerEvent.preventDefault();
                                  openEvent(event.id);
                                }}
                                className="flex w-full items-center gap-2.5 px-3 py-2 text-left hover:bg-sidebar"
                              >
                                <span
                                  aria-hidden
                                  className={`h-2.5 w-2.5 shrink-0 rounded-full ${meta.bar}`}
                                />
                                <span className="min-w-0 flex-1">
                                  <span className="block truncate text-[12.5px] font-medium text-ink">
                                    {event.emoji} {event.title}
                                  </span>
                                  <span className="block text-[10.5px] text-muted">
                                    {DAYS[event.day]} ·{" "}
                                    {fmtRange(event.start, event.duration)}
                                  </span>
                                </span>
                              </button>
                            );
                          })}
                        </>
                      )}

                      {searchResults.tasks.length > 0 && (
                        <>
                          <p className="px-3 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wide text-muted">
                            Tasks
                          </p>
                          {searchResults.tasks.map((task) => (
                            <button
                              key={task.id}
                              type="button"
                              onMouseDown={(pointerEvent) => {
                                pointerEvent.preventDefault();
                                openTask();
                              }}
                              className="flex w-full items-center gap-2.5 px-3 py-2 text-left hover:bg-sidebar"
                            >
                              <span
                                aria-hidden
                                className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-line-strong text-[8px] text-muted"
                              >
                                ✓
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-[12.5px] font-medium text-ink">
                                  {task.title}
                                </span>
                                <span className="block text-[10.5px] text-muted">
                                  {formatDue(task.dueDate, todayISO())}
                                </span>
                              </span>
                            </button>
                          ))}
                        </>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="ms-auto flex items-center gap-2">
              <span
                className="chip"
                title={
                  aiInfo?.model
                    ? `Model: ${aiInfo.model}`
                    : "Isi AI_API_KEY untuk mengaktifkan AI"
                }
              >
                <span
                  aria-hidden
                  className={`h-1.5 w-1.5 rounded-full ${
                    aiInfo === null
                      ? "animate-blink-soft bg-line-strong"
                      : aiInfo.ai
                        ? "bg-pine"
                        : "bg-muted"
                  }`}
                />
                <span className="hidden sm:inline">
                  {aiInfo === null
                    ? "Cek AI…"
                    : aiInfo.ai
                      ? "AI aktif"
                      : "Tanpa AI"}
                </span>
              </span>

              {userEmail && <UserMenu email={userEmail} />}
            </div>
          </header>

          <div className="shrink-0 border-b border-line bg-surface px-2 py-1.5 lg:hidden">
            <nav className="no-scrollbar flex gap-1 overflow-x-auto">
              {navLinks([...WORKSPACE_NAV, ...ACCOUNT_NAV], true)}
            </nav>
          </div>

          <main className="min-h-0 min-w-0 flex-1 overflow-y-auto bg-[#fafafa] p-3 sm:p-5">
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
