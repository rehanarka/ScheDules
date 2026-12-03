"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { findConflicts } from "@/lib/planner";
import { buildInsights, type DayLoad } from "@/lib/insights";
import { DAYS, DAYS_SHORT, hoursLabel } from "@/lib/time";
import { usePlanner } from "@/lib/store";

const LOAD_META: Record<DayLoad, { icon: string; label: string }> = {
  kosong: { icon: "🌙", label: "Hari kosong" },
  longgar: { icon: "🌤️", label: "Longgar" },
  seimbang: { icon: "⚖️", label: "Seimbang" },
  padat: { icon: "🔥", label: "Padat" },
};

export default function InsightView() {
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

  const fixedCount = events.filter((event) => event.kind === "fixed").length;
  const flexibleCount = events.filter((event) => event.kind === "flexible").length;
  const weekPercent = insights
    ? Math.round((insights.weekMinutes / (7 * 24 * 60)) * 100)
    : 0;
  const maxMinutes = Math.max(
    60,
    ...(insights?.perDay.map((stat) => stat.minutes) ?? [0]),
  );

  return (
    <div className="mx-auto max-w-[1100px]">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-muted">
            Insight
          </p>
          <h2 className="font-display text-xl font-extrabold leading-tight sm:text-2xl">
            Ritme minggumu
          </h2>
          <p className="mt-1 text-xs font-semibold text-muted">
            Fakta kecil dari jadwal, bukan penilaian. Pakai untuk mengambil
            keputusan yang lebih tenang.
          </p>
        </div>
        <Link href="/schedule" className="btn btn-secondary">
          ← Kembali ke jadwal
        </Link>
      </div>

        {!hydrated || !insights ? (
          <div className="card px-4 py-10 text-center text-sm font-semibold text-muted">
            Menghitung insight…
          </div>
        ) : (
          <div className="space-y-4">
            <section className="rounded-2xl border border-pine-line bg-pine-soft p-5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="chip bg-surface text-pine-dark">
                  <span aria-hidden>
                    {LOAD_META[insights.todayLoad].icon}
                  </span>
                  {LOAD_META[insights.todayLoad].label}
                </span>
                <span className="text-[11px] font-bold text-pine-dark/70">
                  Hari ini · {DAYS[insights.todayIndex]}
                </span>
              </div>

              <p className="mt-2 font-display text-xl font-extrabold leading-snug text-pine-dark sm:text-2xl">
                {insights.todayMessage}
              </p>

              <div className="mt-4 grid grid-cols-3 gap-3 border-t border-pine-line/70 pt-3 text-center">
                <div>
                  <p className="font-display text-2xl font-extrabold tabular text-pine-dark">
                    {hoursLabel(insights.todayMinutes)}
                  </p>
                  <p className="text-[10.5px] font-bold text-pine-dark/60">
                    terjadwal
                  </p>
                </div>
                <div>
                  <p className="font-display text-2xl font-extrabold tabular text-pine-dark">
                    {hoursLabel(insights.todayFreeMinutes)}
                  </p>
                  <p className="text-[10.5px] font-bold text-pine-dark/60">
                    kosong
                  </p>
                </div>
                <div>
                  <p className="font-display text-2xl font-extrabold tabular text-pine-dark">
                    {insights.todayEvents.length}
                  </p>
                  <p className="text-[10.5px] font-bold text-pine-dark/60">
                    kegiatan
                  </p>
                </div>
              </div>
            </section>

            <section className="card p-4 sm:p-5">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="text-[13px] font-extrabold">Beban minggu ini</h2>
                <span className="text-[11px] font-semibold text-muted tabular">
                  {hoursLabel(insights.weekMinutes)} dari 168 jam
                </span>
              </div>

              <div className="mt-4 flex h-40 items-end gap-2">
                {insights.perDay.map((stat) => {
                  const isToday = stat.day === insights.todayIndex;
                  return (
                    <div
                      key={stat.day}
                      className="flex min-w-0 flex-1 flex-col items-center justify-end gap-1"
                    >
                      <span className="truncate text-[9px] font-bold tabular text-muted">
                        {stat.minutes > 0 ? hoursLabel(stat.minutes) : "—"}
                      </span>
                      <div
                        title={`${DAYS[stat.day]}: ${hoursLabel(
                          stat.minutes,
                        )} · ${stat.count} kegiatan`}
                        className={`w-full rounded-t-md border-b-2 ${
                          isToday
                            ? "border-pine bg-pine"
                            : "border-pine-line bg-pine-soft"
                        }`}
                        style={{
                          height: `${Math.max(
                            6,
                            Math.round((stat.minutes / maxMinutes) * 108),
                          )}px`,
                        }}
                      />
                      <span
                        className={`text-[10px] font-extrabold ${
                          isToday ? "text-pine-dark" : "text-muted"
                        }`}
                      >
                        {DAYS_SHORT[stat.day]}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>

            <div className="grid gap-4 md:grid-cols-2">
              <section className="card p-4 sm:p-5">
                <h2 className="text-[13px] font-extrabold">Fakta jadwal</h2>
                <ul className="mt-3 space-y-2 text-[12px] font-semibold text-ink-soft">
                  <li className="flex gap-2">
                    <span aria-hidden>•</span>
                    {insights.todayFact}
                  </li>
                  <li className="flex gap-2">
                    <span aria-hidden>•</span>
                    Minggu ini terisi {hoursLabel(insights.weekMinutes)} (
                    {weekPercent}% dari 168 jam).
                  </li>
                  <li className="flex gap-2">
                    <span aria-hidden>•</span>
                    Waktu kosong tersisa {hoursLabel(insights.weekFreeMinutes)}.
                  </li>
                  <li className="flex gap-2">
                    <span aria-hidden>•</span>
                    Hari tersibuk: {DAYS[insights.busiest.day]} (
                    {hoursLabel(insights.busiest.minutes)}), paling longgar:{" "}
                    {DAYS[insights.lightest.day]} (
                    {hoursLabel(insights.lightest.minutes)}).
                  </li>
                  <li className="flex gap-2">
                    <span aria-hidden>•</span>
                    {fixedCount} jadwal tetap, {flexibleCount} fleksibel,{" "}
                    {insights.conflicts} bentrok.
                  </li>
                </ul>
              </section>

              <section className="card p-4 sm:p-5">
                <h2 className="text-[13px] font-extrabold">Saran kecil</h2>
                {insights.tips.length === 0 ? (
                  <p className="mt-3 rounded-lg bg-pine-soft px-3 py-2 text-[12px] font-bold text-pine-dark">
                    Tidak ada yang mendesak. Nikmati ritmenya.
                  </p>
                ) : (
                  <ul className="mt-3 space-y-2 text-[12px] font-semibold text-ink-soft">
                    {insights.tips.map((tip) => (
                      <li key={tip} className="flex gap-2">
                        <span aria-hidden className="text-pine-dark">
                          →
                        </span>
                        {tip}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>

            <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3">
              <span aria-hidden className="text-lg">🌱</span>
              <p className="min-w-0 flex-1 text-[12.5px] font-semibold italic text-ink-soft">
                “{insights.encouragement}”
              </p>
              <Link href="/schedule" className="btn btn-primary h-9 text-xs">
                Atur jadwal
              </Link>
            </div>
          </div>
        )}
    </div>
  );
}
