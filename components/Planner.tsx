"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import EventModal from "./EventModal";
import PlanSheet from "./PlanSheet";
import SidePanel from "./SidePanel";
import WeekGrid from "./WeekGrid";
import { buildPlans, findConflictDetails, findConflictSegments } from "@/lib/planner";
import {
  buildAddPlans,
  buildOutOfScopePlans,
  buildRemovalPlans,
  hasAddIntent,
  hasRemovalIntent,
  isSchedulingInstruction,
  parseAddEvents,
  parseRemovalIds,
} from "@/lib/instruction";
import { usePlanner } from "@/lib/store";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { markPlanRunApplied, recordPlanRun } from "@/lib/supabase/planRuns";
import {
  DAYS,
  DAYS_SHORT,
  formatDayDate,
  formatWeekRange,
  weekDates,
} from "@/lib/time";
import type {
  EventKind,
  PlanOption,
  PlanResponse,
  ScheduleEvent,
} from "@/lib/types";

export default function Planner() {
  const {
    events,
    hydrated,
    cloud,
    userId,
    syncError,
    addEvents,
    updateEvent,
    removeEvent,
    clearEvents,
    applyPlan,
    restoreSeed,
  } = usePlanner();

  const [selectedDay, setSelectedDay] = useState(0);
  const [editing, setEditing] = useState<ScheduleEvent | null>(null);
  const [draft, setDraft] = useState<{ day: number; start: number } | null>(null);
  const [defaultKind, setDefaultKind] = useState<EventKind>("flexible");
  const [dates, setDates] = useState<Date[] | null>(null);

  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetLoading, setSheetLoading] = useState(false);
  const [plans, setPlans] = useState<PlanOption[]>([]);
  const [planSource, setPlanSource] = useState<"ai" | "local" | null>(null);
  const [planMessage, setPlanMessage] = useState<string | null>(null);

  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | null>(null);
  const requestSeq = useRef(0);
  const lastRunId = useRef<string | null>(null);
  const openedFromSearch = useRef(false);

  const conflictSegments = useMemo(
    () => findConflictSegments(events),
    [events],
  );
  const conflictDetails = useMemo(
    () => findConflictDetails(events),
    [events],
  );
  const range = dates ? formatWeekRange(dates) : "";

  useEffect(() => {
    const current = weekDates();
    setDates(current);
    setSelectedDay((current[0].getDay() + 6) % 7 === 0 ? 0 : (new Date().getDay() + 6) % 7);
  }, []);

  const openEventById = useCallback(
    (id: string) => {
      const found = events.find((event) => event.id === id);
      if (!found) return;
      setDraft(null);
      setEditing(found);
      setSelectedDay(found.day);
    },
    [events],
  );

  useEffect(() => {
    if (!hydrated || openedFromSearch.current) return;
    const id = new URLSearchParams(window.location.search).get("event");
    if (!id) return;
    if (!events.some((event) => event.id === id)) return;
    openedFromSearch.current = true;
    openEventById(id);
  }, [hydrated, events, openEventById]);

  useEffect(() => {
    function handleOpenEvent(openEvent: Event) {
      const id = (openEvent as CustomEvent<string>).detail;
      if (id) openEventById(id);
    }
    window.addEventListener("jadwalin:open-event", handleOpenEvent);
    return () =>
      window.removeEventListener("jadwalin:open-event", handleOpenEvent);
  }, [openEventById]);

  useEffect(() => {
    return () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
    };
  }, []);

  const notify = useCallback((message: string) => {
    setToast(message);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  const runPlans = useCallback(
    async (sourceEvents: ScheduleEvent[], instruction = "") => {
      const seq = requestSeq.current + 1;
      requestSeq.current = seq;
      setSheetOpen(true);
      setSheetLoading(true);
      setPlanMessage(null);
      try {
        const response = await fetch("/api/recommend", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ events: sourceEvents, instruction }),
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = (await response.json()) as PlanResponse;
        if (seq !== requestSeq.current) return;
        setPlans(
          Array.isArray(data.plans) && data.plans.length > 0
            ? data.plans
            : buildPlans(sourceEvents),
        );
        setPlanSource(data.source === "ai" ? "ai" : "local");
        setPlanMessage(data.message ?? null);

        if (cloud && userId) {
          const supabase = getSupabaseBrowserClient();
          if (supabase) {
            void recordPlanRun(supabase, userId, {
              instruction,
              source: data.source,
              model: data.model,
              plans: data.plans ?? [],
            }).then((result) => {
              if (!result.error && result.id) lastRunId.current = result.id;
            });
          }
        }
      } catch {
        if (seq !== requestSeq.current) return;
        if (instruction.trim() && !isSchedulingInstruction(instruction)) {
          setPlans(buildOutOfScopePlans());
        } else if (hasRemovalIntent(instruction)) {
          setPlans(buildRemovalPlans(parseRemovalIds(instruction, sourceEvents)));
        } else if (hasAddIntent(instruction)) {
          setPlans(
            buildAddPlans(parseAddEvents(instruction), sourceEvents),
          );
        } else {
          setPlans(buildPlans(sourceEvents));
        }
        setPlanSource("local");
        setPlanMessage("Server AI tidak bisa dihubungi, memakai mesin lokal.");
      } finally {
        if (seq === requestSeq.current) setSheetLoading(false);
      }
    },
    [],
  );

  function openCreate(day: number, start: number, kind: EventKind) {
    setEditing(null);
    setDefaultKind(kind);
    setDraft({ day, start });
  }

  function closeModal() {
    setEditing(null);
    setDraft(null);
  }

  function handleSave(saved: ScheduleEvent[]) {
    if (saved.length === 0) return;
    const primary = saved[0];
    const exists = events.some((item) => item.id === primary.id);

    if (exists) {
      updateEvent(primary);
      const next = events.map((item) =>
        item.id === primary.id ? primary : item,
      );
      closeModal();
      if (primary.kind === "fixed") void runPlans(next);
      else notify("Jadwal diperbarui.");
      return;
    }

    addEvents(saved);
    const next = [...events, ...saved];
    closeModal();
    if (saved.length > 1) notify(`${saved.length} jadwal ditambahkan.`);
    void runPlans(next);
  }

  function handleDelete(id: string) {
    removeEvent(id);
    setEditing(null);
    setDraft(null);
    notify("Jadwal dihapus.");
  }

  function handleMove(id: string, day: number, start: number) {
    const target = events.find((item) => item.id === id);
    if (!target || target.kind === "fixed") return;
    if (target.day === day && target.start === start) return;
    updateEvent({ ...target, day, start });
    notify("Jadwal digeser. Klik “Susun ulang” untuk merapikan.");
  }

  function handleApply(plan: PlanOption) {
    applyPlan(plan.placements, plan.removeIds, plan.added);
    setSheetOpen(false);

    if (cloud && userId && lastRunId.current) {
      const supabase = getSupabaseBrowserClient();
      if (supabase) {
        void markPlanRunApplied(supabase, lastRunId.current, plan.id);
      }
      lastRunId.current = null;
    }

    const added = plan.added?.length ?? 0;
    const removed = plan.removeIds?.length ?? 0;
    const parts: string[] = [];
    if (added > 0) parts.push(`${added} jadwal ditambahkan`);
    if (removed > 0) parts.push(`${removed} jadwal dihapus`);
    notify(parts.length > 0 ? `${parts.join(", ")}.` : "Jadwal berhasil diperbarui.");
  }

  function handleClearAll() {
    if (events.length === 0) return;
    if (
      !window.confirm(
        `Hapus semua ${events.length} jadwal? Tindakan ini tidak bisa dibatalkan.`,
      )
    ) {
      return;
    }
    clearEvents();
    notify("Semua jadwal dihapus.");
  }

  function handleRestore() {
    if (
      events.length > 0 &&
      !window.confirm(
        "Kembalikan ke contoh awal? Jadwal yang sekarang akan diganti.",
      )
    ) {
      return;
    }
    restoreSeed();
    notify("Contoh jadwal dimuat.");
  }

  const emptyState = hydrated && events.length === 0;

  return (
    <>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-muted">
            Jadwal
          </p>
          <h2 className="font-display text-xl font-extrabold leading-tight sm:text-2xl">
            Jadwal mingguan
          </h2>
          <p className="mt-0.5 text-xs font-semibold tabular text-muted">
            {range || "Atur jadwal, biarkan AI merapikan"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleClearAll}
            disabled={events.length === 0 || sheetLoading}
            className="btn btn-ghost text-danger disabled:opacity-40"
          >
            <span aria-hidden>🗑</span>
            Hapus semua jadwal
          </button>
          <button
            type="button"
            onClick={() => void runPlans(events)}
            disabled={sheetLoading}
            className="btn btn-secondary"
          >
            <span aria-hidden>✨</span>
            Susun ulang
          </button>
          <button
            type="button"
            onClick={() => openCreate(selectedDay, 9 * 60, "flexible")}
            className="btn btn-primary"
          >
            <span aria-hidden>+</span>
            Tambah jadwal
          </button>
        </div>
      </div>

      {syncError && (
        <div
          role="alert"
          className="mb-3 rounded-xl border border-danger-line bg-danger-soft px-3.5 py-2.5 text-[11.5px] font-bold text-danger"
        >
          <p className="font-extrabold">Sinkronisasi gagal</p>
          <p className="mt-0.5 font-semibold">{syncError}</p>
        </div>
      )}

      {emptyState && (
          <div className="mb-3 flex flex-wrap items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3">
            <span aria-hidden className="text-xl">🗓️</span>
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-extrabold">Belum ada jadwal</p>
              <p className="text-xs font-semibold text-muted">
                Tambah jadwal tetap dulu, atau muat contoh untuk melihat cara AI
                menyusun ulang.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleRestore}
                className="btn btn-secondary h-9 text-xs"
              >
                Muat contoh
              </button>
              <button
                type="button"
                onClick={() => openCreate(selectedDay, 9 * 60, "fixed")}
                className="btn btn-primary h-9 text-xs"
              >
                Tambah jadwal
              </button>
            </div>
          </div>
        )}

        <div className="mb-2 flex gap-1.5 overflow-x-auto pb-1 no-scrollbar lg:hidden">
          {DAYS.map((day, index) => {
            const date = dates?.[index];
            const active = selectedDay === index;
            return (
              <button
                key={day}
                type="button"
                onClick={() => setSelectedDay(index)}
                aria-pressed={active}
                className={`flex h-11 shrink-0 flex-col items-center justify-center gap-0.5 rounded-xl border px-2 transition-colors ${
                  active
                    ? "border-primary bg-primary text-white"
                    : "border-line bg-surface text-ink-soft hover:border-line-strong"
                }`}
                style={{ minWidth: 44 }}
              >
                <span className="text-[11px] font-extrabold">
                  {DAYS_SHORT[index]}
                </span>
                <span
                  className={`text-[9px] font-semibold tabular ${
                    active ? "text-white/80" : "text-muted"
                  }`}
                >
                  {date ? formatDayDate(date) : ""}
                </span>
              </button>
            );
          })}
        </div>

        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="flex min-w-0 flex-col gap-2">
            <WeekGrid
              events={events}
              conflictSegments={conflictSegments}
              selectedDay={selectedDay}
              ready={hydrated}
              onSelectDay={setSelectedDay}
              onCreateAt={(day, start) => openCreate(day, start, "flexible")}
              onEdit={(event) => {
                setDraft(null);
                setEditing(event);
              }}
              onMove={handleMove}
            />
            <p className="px-1 text-[11px] font-semibold text-muted">
              Klik area kosong untuk menambah jadwal. Tarik kartu bertanda ⠿ untuk
              memindahkannya secara manual.
            </p>
          </div>

          <SidePanel
            conflictDetails={conflictDetails}
            onAskAI={(instruction) => void runPlans(events, instruction)}
            onNotify={notify}
            onRestoreSeed={handleRestore}
          />
        </div>

      {(editing || draft) && (
        <EventModal
          key={editing?.id ?? `${draft?.day}-${draft?.start}-${defaultKind}`}
          event={editing}
          draft={draft}
          defaultKind={defaultKind}
          onClose={closeModal}
          onSave={handleSave}
          onDelete={handleDelete}
        />
      )}

      <PlanSheet
        open={sheetOpen}
        loading={sheetLoading}
        plans={plans}
        source={planSource}
        message={planMessage}
        events={events}
        onClose={() => setSheetOpen(false)}
        onApply={handleApply}
        onRetry={(instruction) => void runPlans(events, instruction)}
      />

      <div aria-live="polite" className="sr-only">
        {toast ?? ""}
      </div>
      {toast && (
        <div className="animate-fade-up fixed bottom-6 left-1/2 z-[60] w-max max-w-[92vw] -translate-x-1/2 rounded-xl bg-ink px-4 py-2.5 text-center text-xs font-bold text-white shadow-lg">
          {toast}
        </div>
      )}
    </>
  );
}
