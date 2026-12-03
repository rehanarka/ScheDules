"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { CATEGORY_META } from "@/lib/types";
import { usePlanner } from "@/lib/store";
import { buildInsights, type DayLoad } from "@/lib/insights";
import { findConflictDetails } from "@/lib/planner";
import { segmentsForDay } from "@/lib/segments";
import { fmtRange, hoursLabel } from "@/lib/time";
import {
  formatDue,
  formatLongDate,
  greetingFor,
  todayISO,
} from "@/lib/tasks";

const LOAD_META: Record<DayLoad, { icon: string; label: string; chip: string }> =
  {
    kosong: { icon: "🌙", label: "Kosong", chip: "bg-paper text-muted" },
    longgar: {
      icon: "🌤️",
      label: "Longgar",
      chip: "bg-pine-soft text-pine-dark",
    },
    seimbang: {
      icon: "⚖️",
      label: "Seimbang",
      chip: "bg-kerja-soft text-kerja-bar",
    },
    padat: { icon: "🔥", label: "Padat", chip: "bg-sosial-soft text-ink-soft" },
  };

export default function DashboardView() {
  const {
    events,
    tasks,
    hydrated,
    userEmail,
    toggleTask,
  } = usePlanner();
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(new Date());
  }, []);

  const conflictDetails = useMemo(
    () => findConflictDetails(events),
    [events],
  );
  const insights = useMemo(
    () => (now ? buildInsights(events, conflictDetails.length, now) : null),
    [events, conflictDetails.length, now],
  );

  const todaySegments = useMemo(() => {
    if (!now) return [];
    const todayIndex = (now.getDay() + 6) % 7;
    return segmentsForDay(events, todayIndex).sort((a, b) => a.start - b.start);
  }, [events, now]);

  const nowMinutes = now ? now.getHours() * 60 + now.getMinutes() : 0;
  const nextSegment =
    todaySegments.find((segment) => segment.start > nowMinutes) ?? null;

  const today = todayISO();
  const openTasks = tasks
    .filter((task) => !task.done)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const eventIds = new Set(events.map((event) => event.id));
  const unscheduledTasks = openTasks.filter(
    (task) => !task.scheduledEventId || !eventIds.has(task.scheduledEventId),
  );
  const scheduledTasks = openTasks.filter(
    (task) => task.scheduledEventId && eventIds.has(task.scheduledEventId),
  );
  const overdueTasks = unscheduledTasks.filter((task) => task.dueDate < today);
  const dueTodayTasks = unscheduledTasks.filter(
    (task) => task.dueDate === today,
  );
  const taskPreview = [...overdueTasks, ...dueTodayTasks, ...unscheduledTasks]
    .filter(
      (task, index, list) =>
        list.findIndex((item) => item.id === task.id) === index,
    )
    .slice(0, 3);

  const name = useMemo(() => {
    const raw = userEmail?.split("@")[0] ?? "kamu";
    return raw
      .split(/[._-]/)
      .filter(Boolean)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(" ");
  }, [userEmail]);

  if (!hydrated || !now || !insights) {
    return (
      <div className="card px-4 py-10 text-center text-sm font-semibold text-muted">
        Memuat dashboard…
      </div>
    );
  }

  const hour = now.getHours();
  const load = LOAD_META[insights.todayLoad];
  const weekPercent = Math.round(
    (insights.weekMinutes / (7 * 24 * 60)) * 100,
  );

  return (
    <div className="mx-auto max-w-[1200px] space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-muted">
            Dashboard
          </p>
          <h2 className="font-display text-xl font-extrabold leading-tight sm:text-2xl">
            {greetingFor(hour)}, {name}
          </h2>
          <p className="mt-1 text-xs font-semibold text-muted">
            {formatLongDate(now)} · {todaySegments.length} kegiatan hari ini ·{" "}
            {openTasks.length} task terbuka
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/schedule" className="btn btn-secondary">
            Buka jadwal
          </Link>
          <Link href="/tasks" className="btn btn-primary">
            + Tambah task
          </Link>
        </div>
      </div>

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <section className="card overflow-hidden">
          <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
            <div>
              <h3 className="text-[13px] font-extrabold">Today activity</h3>
              <p className="text-[11px] font-semibold text-muted">
                {formatLongDate(now)}
              </p>
            </div>
            <Link
              href="/schedule"
              className="text-[11px] font-semibold text-primary underline decoration-primary-line underline-offset-2"
            >
              Lihat jadwal →
            </Link>
          </header>

          {todaySegments.length === 0 ? (
            <div className="px-4 py-12 text-center">
              <span aria-hidden className="text-xl">
                🌤️
              </span>
              <p className="mt-1 font-display text-sm font-extrabold">
                Tidak ada kegiatan hari ini
              </p>
              <p className="mt-0.5 text-xs font-semibold text-muted">
                Kosong bukan masalah. Nikmati, atau tambah satu kegiatan kecil.
              </p>
              <Link href="/schedule" className="btn btn-secondary mt-3 h-9 text-xs">
                Buka jadwal
              </Link>
            </div>
          ) : (
            <ol className="divide-y divide-line">
              {todaySegments.map((segment) => {
                const meta = CATEGORY_META[segment.event.category];
                const segmentEnd = segment.start + segment.duration;
                const isNow =
                  segment.start <= nowMinutes && segmentEnd > nowMinutes;
                const isPast = segmentEnd <= nowMinutes;
                const isNext =
                  nextSegment?.event.id === segment.event.id &&
                  nextSegment?.start === segment.start;
                return (
                  <li
                    key={`${segment.event.id}-${segment.start}`}
                    className={`flex items-start gap-3 px-4 py-3 ${
                      isNow ? "bg-primary-soft/60" : ""
                    }`}
                  >
                    <span className="w-[74px] shrink-0 pt-0.5 text-[10.5px] font-bold tabular text-muted">
                      {fmtRange(segment.start, segment.duration)}
                    </span>
                    <span
                      aria-hidden
                      className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${meta.bar} ${
                        isPast ? "opacity-40" : ""
                      }`}
                    />
                    <div className="min-w-0 flex-1">
                      <p
                        className={`truncate text-[13px] font-bold ${
                          isPast ? "text-muted" : "text-ink"
                        }`}
                      >
                        {segment.event.title}
                        {segment.part === "end" ? " (lanjutan)" : ""}
                      </p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10.5px] font-semibold text-muted">
                        <span>{meta.label}</span>
                        {isNow && (
                          <span className="rounded-full bg-pine px-1.5 text-[9px] font-bold text-white">
                            Sekarang
                          </span>
                        )}
                        {isNext && !isNow && (
                          <span className="rounded-full bg-kerja-soft px-1.5 text-[9px] font-bold text-kerja-bar">
                            Berikutnya
                          </span>
                        )}
                      </p>
                    </div>
                    <span aria-hidden className="pt-0.5 text-sm">
                      {segment.event.emoji}
                    </span>
                  </li>
                );
              })}
            </ol>
          )}
        </section>

        <div className="space-y-4">
          <section className="card p-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[13px] font-extrabold">Beban minggu ini</h3>
              <span className={`chip ${load.chip}`}>
                <span aria-hidden>{load.icon}</span>
                {load.label}
              </span>
            </div>
            <div className="mt-3 flex items-end justify-between">
              <div>
                <p className="font-display text-2xl font-extrabold tabular">
                  {hoursLabel(insights.weekMinutes)}
                </p>
                <p className="text-[10.5px] font-semibold text-muted">
                  terjadwal dari 168 jam
                </p>
              </div>
              <p className="text-[11px] font-bold tabular text-muted">
                {weekPercent}%
              </p>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-paper">
              <div
                className="h-full rounded-full bg-primary"
                style={{ width: `${Math.min(100, weekPercent)}%` }}
              />
            </div>
            <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-[10.5px] font-semibold text-muted">
              <span>{hoursLabel(insights.weekFreeMinutes)} kosong</span>
              <span>·</span>
              <span>{insights.conflicts} bentrok</span>
              <span>·</span>
              <span>
                tersibuk {hoursLabel(insights.busiest.minutes)}
              </span>
            </div>
            <Link
              href="/insight"
              className="mt-3 inline-block text-[11px] font-semibold text-primary underline decoration-primary-line underline-offset-2"
            >
              Lihat insight →
            </Link>
          </section>

          <section className="card overflow-hidden">
            <header className="flex items-center justify-between gap-2 border-b border-line px-4 py-2.5">
              <h3 className="text-[13px] font-extrabold">Tasks</h3>
              <Link
                href="/tasks"
                className="text-[11px] font-extrabold text-muted hover:text-ink"
              >
                Semua →
              </Link>
            </header>
            <div className="flex gap-4 px-4 py-2.5 text-[10.5px] font-semibold text-muted">
              <span>
                <strong className="font-extrabold text-ink">
                  {dueTodayTasks.length}
                </strong>{" "}
                hari ini
              </span>
              <span>
                <strong className="font-extrabold text-danger">
                  {overdueTasks.length}
                </strong>{" "}
                terlambat
              </span>
              <span>
                <strong className="font-extrabold text-ink">
                  {openTasks.length}
                </strong>{" "}
                terbuka
              </span>
              <span>
                <strong className="font-extrabold text-primary">
                  {scheduledTasks.length}
                </strong>{" "}
                terjadwal
              </span>
            </div>
            {taskPreview.length === 0 ? (
              <p className="px-4 pb-4 text-[11.5px] font-semibold text-muted">
                {scheduledTasks.length > 0
                  ? "Semua task sudah terjadwal. Lihat bloknya di kalender."
                  : "Belum ada task. Tambah satu hal kecil yang ingin diselesaikan."}
              </p>
            ) : (
              <ul className="divide-y divide-line border-t border-line">
                {taskPreview.map((task) => {
                  const overdue = task.dueDate < today;
                  return (
                    <li
                      key={task.id}
                      className="flex items-center gap-2.5 px-4 py-2"
                    >
                      <button
                        type="button"
                        onClick={() => toggleTask(task.id)}
                        aria-label={`Tandai selesai: ${task.title}`}
                        className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2 border-line-strong text-[8px] text-transparent hover:border-pine"
                      >
                        ✓
                      </button>
                      <span className="min-w-0 flex-1 truncate text-[12px] font-bold">
                        {task.title}
                      </span>
                      <span
                        className={`shrink-0 text-[10px] font-bold ${
                          overdue ? "text-danger" : "text-muted"
                        }`}
                      >
                        {formatDue(task.dueDate, today)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="card p-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[13px] font-extrabold">Insight hari ini</h3>
              <span className={`chip ${load.chip}`}>
                <span aria-hidden>{load.icon}</span>
                {load.label}
              </span>
            </div>
            <p className="mt-2 text-[12px] font-semibold leading-relaxed text-ink-soft">
              {insights.todayMessage}
            </p>
            <p className="mt-2 text-[11px] font-semibold italic text-muted">
              “{insights.encouragement}”
            </p>
          </section>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Link
          href="/schedule"
          className="card flex items-center gap-3 p-3 transition-colors hover:bg-surface"
        >
          <span aria-hidden className="text-lg">
            🗓️
          </span>
          <span className="min-w-0">
            <span className="block text-[12px] font-extrabold">Jadwal</span>
            <span className="block text-[10.5px] font-semibold text-muted">
              {hoursLabel(insights.todayMinutes)} hari ini
            </span>
          </span>
          <span aria-hidden className="ms-auto text-muted">→</span>
        </Link>
        <Link
          href="/insight"
          className="card flex items-center gap-3 p-3 transition-colors hover:bg-surface"
        >
          <span aria-hidden className="text-lg">
            📊
          </span>
          <span className="min-w-0">
            <span className="block text-[12px] font-extrabold">Insight</span>
            <span className="block text-[10.5px] font-semibold text-muted">
              {insights.todayLoad === "padat"
                ? "Hari ini padat"
                : insights.todayLoad === "kosong"
                  ? "Hari ini kosong"
                  : "Ritme hari ini"}
            </span>
          </span>
          <span aria-hidden className="ms-auto text-muted">→</span>
        </Link>
        <Link
          href="/settings"
          className="card flex items-center gap-3 p-3 transition-colors hover:bg-surface"
        >
          <span aria-hidden className="text-lg">
            ⚙️
          </span>
          <span className="min-w-0">
            <span className="block text-[12px] font-extrabold">Pengaturan</span>
            <span className="block text-[10.5px] font-semibold text-muted">
              Akun & preferensi
            </span>
          </span>
          <span aria-hidden className="ms-auto text-muted">→</span>
        </Link>
      </div>
    </div>
  );
}
