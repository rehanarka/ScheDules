"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { findConflicts } from "@/lib/planner";
import { buildInsights, type DayLoad } from "@/lib/insights";
import { hoursLabel } from "@/lib/time";
import { usePlanner } from "@/lib/store";

const LOAD_STYLE: Record<
  DayLoad,
  { icon: string; label: string; chip: string }
> = {
  kosong: { icon: "🌙", label: "Hari kosong", chip: "bg-paper text-muted" },
  longgar: { icon: "🌤️", label: "Longgar", chip: "bg-pine-soft text-pine-dark" },
  seimbang: { icon: "⚖️", label: "Seimbang", chip: "bg-kerja-soft text-kerja-bar" },
  padat: { icon: "🔥", label: "Padat", chip: "bg-sosial-soft text-ink-soft" },
};

export default function TodayInsight() {
  const { events, hydrated } = usePlanner();
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(new Date());
  }, []);

  const conflicts = useMemo(() => findConflicts(events), [events]);
  const insights = useMemo(
    () => (now ? buildInsights(events, conflicts.size, now) : null),
    [events, conflicts, now],
  );

  if (!hydrated || !insights) return null;

  const style = LOAD_STYLE[insights.todayLoad];

  return (
    <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-line bg-surface px-3.5 py-2.5">
      <span className={`chip ${style.chip}`}>
        <span aria-hidden>{style.icon}</span>
        {style.label}
      </span>
      <span className="rounded-full bg-paper px-2 py-0.5 text-[10.5px] font-bold tabular text-muted">
        {hoursLabel(insights.todayMinutes)} terjadwal
      </span>
      <p className="min-w-0 flex-1 text-[11.5px] font-semibold leading-snug text-ink-soft">
        {insights.todayMessage}
      </p>
      <Link
        href="/insight"
        className="text-[11px] font-semibold text-primary underline decoration-primary-line underline-offset-2"
      >
        Insight lengkap →
      </Link>
    </div>
  );
}
