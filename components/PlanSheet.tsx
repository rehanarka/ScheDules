"use client";

import { useState } from "react";
import { DAYS_SHORT, durationLabel, fmtRange, fmtTime } from "@/lib/time";
import type { PlanOption, ScheduleEvent } from "@/lib/types";
import { useDialogA11y } from "@/lib/useDialogA11y";

const LETTERS = ["A", "B", "C"];

interface PlanSheetProps {
  open: boolean;
  loading: boolean;
  plans: PlanOption[];
  source: "ai" | "local" | null;
  message?: string | null;
  events: ScheduleEvent[];
  onClose: () => void;
  onApply: (plan: PlanOption) => void;
  onRetry: (instruction: string) => void;
}

export default function PlanSheet({
  open,
  loading,
  plans,
  source,
  message,
  events,
  onClose,
  onApply,
  onRetry,
}: PlanSheetProps) {
  const [instruction, setInstruction] = useState("");
  const dialogRef = useDialogA11y<HTMLDivElement>(onClose, open);
  const noFlexible = Boolean(
    message &&
      /belum ada jadwal (fleksibel|tambahan)|semua jadwal terkunci/i.test(
        message,
      ),
  );

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="plan-title"
        onClick={(clickEvent) => clickEvent.stopPropagation()}
        className="animate-sheet-up flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-t-2xl border border-line bg-surface shadow-2xl sm:rounded-2xl"
      >
        <header className="shrink-0 border-b border-line px-4 pb-3 pt-3.5 sm:px-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2
                  id="plan-title"
                  className="font-display text-lg font-extrabold leading-tight"
                >
                  Rekomendasi jadwal
                </h2>
                <span
                  className={`chip ${
                    source === "ai" ? "bg-pine-soft text-pine-dark" : ""
                  }`}
                  title={
                    source === "ai"
                      ? "Opsi dibuat oleh model AI"
                      : "Diproses parser lokal secara instan, tanpa memanggil AI (hemat kuota)"
                  }
                >
                  {loading
                    ? "Menyusun…"
                    : source === "ai"
                      ? "✨ AI"
                      : "⚡ Instan"}
                </span>
              </div>
              <p className="mt-0.5 text-xs font-semibold text-muted">
                Jadwal tetap hanya digeser bila benar-benar bentrok. Permintaan
                hapus ditandai sebelum kamu terapkan.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="btn btn-ghost h-9 w-9 shrink-0 p-0 text-base"
              aria-label="Tutup"
            >
              ✕
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto px-4 py-3.5 sm:px-5">
          {message && !loading && !noFlexible && (
            <p className="mb-3 rounded-lg border border-line bg-paper px-3 py-2 text-[11.5px] font-semibold text-ink-soft">
              {message}
            </p>
          )}

          <form
            onSubmit={(submitEvent) => {
              submitEvent.preventDefault();
              onRetry(instruction.trim());
            }}
            className="mb-4 flex flex-col gap-2 sm:flex-row"
          >
            <label htmlFor="plan-instruction" className="sr-only">
              Instruksi tambahan untuk AI
            </label>
            <input
              id="plan-instruction"
              value={instruction}
              onChange={(inputEvent) => setInstruction(inputEvent.target.value)}
              placeholder="Minta tambahan, misal: jangan taruh olahraga sebelum jam 7"
              className="field h-10 flex-1 text-[13px]"
            />
            <button
              type="submit"
              disabled={loading}
              className="btn btn-secondary h-10 shrink-0 disabled:opacity-50"
            >
              Susun ulang
            </button>
          </form>

          {loading ? (
            <div aria-live="polite">
              <div className="grid gap-3 md:grid-cols-3">
                {LETTERS.map((letter) => (
                  <div
                    key={letter}
                    className="rounded-xl border border-line bg-surface p-3"
                  >
                    <div className="h-3.5 w-24 animate-pulse rounded bg-line" />
                    <div className="mt-2 h-3 w-32 animate-pulse rounded bg-line/70" />
                    <div className="mt-3 space-y-1.5">
                      <div className="h-10 animate-pulse rounded-lg bg-line/60" />
                      <div className="h-10 animate-pulse rounded-lg bg-line/60" />
                      <div className="h-10 animate-pulse rounded-lg bg-line/60" />
                    </div>
                  </div>
                ))}
              </div>
              <p className="animate-blink-soft mt-3 text-center text-xs font-bold text-muted">
                AI sedang menyusun slot paling nyaman…
              </p>
            </div>
          ) : noFlexible ? (
            <div className="rounded-xl border border-line bg-paper px-4 py-8 text-center">
              <span aria-hidden className="text-xl">
                🔒
              </span>
              <p className="mt-1 font-display text-sm font-extrabold">
                Semua jadwal terkunci
              </p>
              <p className="mx-auto mt-1 max-w-md text-[12px] font-semibold leading-relaxed text-muted">
                AI butuh minimal satu jadwal{" "}
                <strong className="text-ink-soft">Fleksibel</strong>, atau jadwal{" "}
                <strong className="text-ink-soft">Tetap</strong> dengan opsi
                “Boleh digeser saat bentrok” aktif. Semua jadwalmu saat ini
                terkunci, jadi tidak ada yang bisa disusun ulang.
              </p>
              <p className="mt-2 text-[11px] font-semibold text-muted">
                {message}
              </p>
            </div>
          ) : plans.length === 0 ? (
            <p className="rounded-xl border border-dashed border-line-strong px-4 py-10 text-center text-sm font-semibold text-muted">
              Belum ada jadwal tambahan yang bisa disusun. Tambah jadwal dulu.
            </p>
          ) : (
            <div
              className={
                plans.length === 1
                  ? "grid max-w-xl gap-3"
                  : "grid gap-3 md:grid-cols-3"
              }
            >
              {plans.map((plan, index) => {
                const rows = plan.placements.flatMap((placement) => {
                  const event = events.find((item) => item.id === placement.id);
                  if (!event) return [];
                  const moved =
                    event.day !== placement.day || event.start !== placement.start;
                  return [{ event, placement, moved }];
                });
                const movedRows = rows.filter((row) => row.moved);
                const fixedRows = movedRows.filter(
                  (row) => row.event.kind === "fixed",
                );
                const removedRows = (plan.removeIds ?? []).flatMap((id) => {
                  const event = events.find((item) => item.id === id);
                  return event ? [event] : [];
                });
                const addedRows = plan.added ?? [];

                return (
                  <article
                    key={plan.id}
                    className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-line bg-surface"
                  >
                    <div className="flex items-start gap-2 border-b border-line px-3 py-2.5">
                      <span
                        aria-hidden
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-pine-soft text-[11px] font-extrabold text-pine-dark"
                      >
                        {LETTERS[index] ?? index + 1}
                      </span>
                      <div className="min-w-0">
                        <h3 className="truncate text-[13px] font-extrabold leading-tight">
                          {plan.title}
                        </h3>
                        <p className="truncate text-[10.5px] font-semibold text-muted">
                          {plan.vibe}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-1 flex-col gap-2 p-3">
                      <p className="text-[11.5px] font-semibold text-ink-soft">
                        {plan.summary}
                      </p>

                      {fixedRows.length > 0 && (
                        <p className="rounded-lg border border-sosial-line bg-sosial-soft px-2 py-1.5 text-[10.5px] font-bold leading-snug text-ink-soft">
                          <span aria-hidden>⚠</span> Opsi ini menggeser{" "}
                          {fixedRows.length} jadwal tetap:{" "}
                          {fixedRows.map((row) => row.event.title).join(", ")}.
                        </p>
                      )}

                      {removedRows.length > 0 && (
                        <div className="flex flex-col gap-1.5">
                          {removedRows.map((event) => (
                            <div
                              key={event.id}
                              className="rounded-lg border border-danger-line bg-danger-soft/60 px-2.5 py-2"
                            >
                              <p className="flex items-center gap-1.5 text-[11.5px] font-extrabold">
                                <span aria-hidden>{event.emoji}</span>
                                <span className="truncate text-danger line-through">
                                  {event.title}
                                </span>
                                <span className="ms-auto shrink-0 rounded bg-danger px-1.5 py-px text-[9px] font-bold text-white">
                                  Dihapus
                                </span>
                              </p>
                              <p className="mt-0.5 text-[10.5px] font-semibold text-muted tabular">
                                {DAYS_SHORT[event.day]}{" "}
                                {fmtRange(event.start, event.duration)}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}

                      {addedRows.length > 0 && (
                        <div className="flex flex-col gap-1.5">
                          {addedRows.map((item, index) => (
                            <div
                              key={`${item.title}-${item.day}-${item.start}-${index}`}
                              className="rounded-lg border border-pine-line bg-pine-soft/60 px-2.5 py-2"
                            >
                              <p className="flex items-center gap-1.5 text-[11.5px] font-extrabold">
                                <span aria-hidden>{item.emoji}</span>
                                <span className="truncate">{item.title}</span>
                                <span className="ms-auto shrink-0 rounded bg-pine px-1.5 py-px text-[9px] font-bold text-white">
                                  Baru
                                </span>
                              </p>
                              <p className="mt-0.5 text-[10.5px] font-semibold text-muted tabular">
                                {DAYS_SHORT[item.day]}{" "}
                                {fmtRange(item.start, item.duration)} ·{" "}
                                {item.kind === "fixed" ? "Tetap" : "Fleksibel"}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="scroll-thin flex max-h-[280px] flex-col gap-1.5 overflow-y-auto pe-0.5">
                        {movedRows.length === 0 &&
                        removedRows.length === 0 &&
                        addedRows.length === 0 ? (
                          <p
                            className={`rounded-lg px-2 py-2 text-[11px] font-bold ${
                              plan.warnings.length > 0
                                ? "bg-paper text-ink-soft"
                                : "bg-pine-soft text-pine-dark"
                            }`}
                          >
                            {plan.warnings.length > 0
                              ? "Tidak ada perubahan pada jadwal."
                              : "Sudah paling nyaman, tidak ada yang perlu digeser."}
                          </p>
                        ) : (
                          movedRows.map(({ event, placement }) => (
                            <div
                              key={event.id}
                              className="rounded-lg bg-paper px-2.5 py-2"
                            >
                              <p className="flex items-center gap-1.5 text-[11.5px] font-extrabold">
                                <span aria-hidden>{event.emoji}</span>
                                <span className="truncate">{event.title}</span>
                                {event.kind === "fixed" && (
                                  <span className="shrink-0 rounded bg-sosial-soft px-1.5 py-px text-[9px] font-bold text-ink-soft">
                                    Tetap
                                  </span>
                                )}
                                <span className="ms-auto shrink-0 rounded bg-surface px-1.5 text-[9.5px] font-bold text-muted">
                                  {durationLabel(event.duration)}
                                </span>
                              </p>
                              <p className="mt-1 flex flex-wrap items-center gap-1.5 text-[10.5px] font-bold">
                                <span className="rounded bg-surface px-1.5 py-0.5 tabular text-muted line-through">
                                  {DAYS_SHORT[event.day]} {fmtTime(event.start)}
                                </span>
                                <span aria-hidden className="text-muted">→</span>
                                <span className="rounded bg-pine-soft px-1.5 py-0.5 tabular text-pine-dark">
                                  {DAYS_SHORT[placement.day]} {fmtTime(placement.start)}
                                </span>
                              </p>
                              {placement.note && (
                                <p className="mt-1 text-[10.5px] font-semibold italic text-muted">
                                  “{placement.note}”
                                </p>
                              )}
                            </div>
                          ))
                        )}
                      </div>

                      {plan.warnings.length > 0 && (
                        <ul className="rounded-lg border border-danger-line bg-danger-soft px-2 py-1.5 text-[10.5px] font-semibold text-danger">
                          {plan.warnings.map((warning) => (
                            <li key={warning}>
                              <span aria-hidden>⚠</span> {warning}
                            </li>
                          ))}
                        </ul>
                      )}

                      <button
                        type="button"
                        onClick={() => onApply(plan)}
                        disabled={
                          plan.placements.length === 0 &&
                          removedRows.length === 0 &&
                          addedRows.length === 0
                        }
                        className="btn btn-primary mt-auto w-full disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {plan.placements.length === 0 &&
                        removedRows.length === 0 &&
                        addedRows.length === 0
                          ? "Tidak ada perubahan"
                          : "Pakai opsi ini"}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
