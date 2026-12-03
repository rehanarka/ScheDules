"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  { href: "/", label: "Jadwal", icon: "🗓️" },
  { href: "/insight", label: "Insight", icon: "📊" },
  { href: "/settings", label: "Pengaturan", icon: "⚙️" },
];

export default function AppNav() {
  const pathname = usePathname();

  return (
    <nav aria-label="Menu utama" className="no-scrollbar flex gap-1 overflow-x-auto">
      {ITEMS.map((item) => {
        const active =
          item.href === "/"
            ? pathname === "/"
            : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-[11.5px] font-extrabold transition-colors ${
              active
                ? "bg-pine-soft text-pine-dark"
                : "text-muted hover:bg-surface hover:text-ink-soft"
            }`}
          >
            <span aria-hidden>{item.icon}</span>
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
