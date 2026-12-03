"use client";

import { useState } from "react";
import {
  ALL_DAYS,
  CATEGORY_META,
  PRIORITY_META,
  type Category,
  type EventKind,
  type Priority,
  type ScheduleEvent,
} from "@/lib/types";
import { DAYS, DAYS_SHORT, durationLabel, fmtTime, parseTime } from "@/lib/time";
import { useDialogA11y } from "@/lib/useDialogA11y";

const EMOJIS = ["✨", "🎓", "💼", "🏃", "😴", "🫂", "📚", "🍜", "🎮", "🎨", "🧘", "🛒"];
const CATEGORIES = Object.keys(CATEGORY_META) as Category[];

interface WorkShift {
  label: string;
  start: number;
  end: number;
}

const WORK_SHIFTS: WorkShift[] = [
  { label: "Pagi", start: 6 * 60, end: 14 * 60 },
  { label: "Siang", start: 14 * 60, end: 22 * 60 },
  { label: "Malam", start: 22 * 60, end: 6 * 60 },
  { label: "Kantor", start: 9 * 60, end: 17 * 60 },
];

function endLabel(start: number, duration: number): string {
  const end = start + duration;
  if (end <= 24 * 60) return fmtTime(end);
  return `${fmtTime(end - 24 * 60)} besoknya`;
}

function durationBetween(start: number, end: number): number {
  if (end === start) return 0;
  return end > start ? end - start : 24 * 60 - start + end;
}

interface EventModalProps {
  event: ScheduleEvent | null;
  draft: { day: number; start: number } | null;
  defaultKind: EventKind;
  onClose: () => void;
  onSave: (events: ScheduleEvent[]) => void;
  onDelete: (id: string) => void;
}

interface ExtraSlot {
  key: string;
  day: number;
  start: number;
  end: number;
}

export default function EventModal({
  event,
  draft,
  defaultKind,
  onClose,
  onSave,
  onDelete,
}: EventModalProps) {
  const dialogRef = useDialogA11y<HTMLDivElement>(onClose);
  const [id] = useState(
    () => event?.id ?? `ev-${Math.random().toString(36).slice(2, 10)}`,
  );
  const [form, setForm] = useState<ScheduleEvent>(() =>
    event ?? {
      id,
      title: "",
      category: "lainnya",
      emoji: "✨",
      day: draft?.day ?? 0,
      start: draft?.start ?? 9 * 60,
      duration: 60,
      kind: defaultKind,
      allowMove: defaultKind === "fixed" ? true : undefined,
      priority: 2,
      window:
        defaultKind === "flexible"
          ? { days: ALL_DAYS, from: 6 * 60, to: 23 * 60 }
          : undefined,
    },
  );
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [extras, setExtras] = useState<ExtraSlot[]>([]);
  const [end, setEnd] = useState(() => {
    const start = event?.start ?? draft?.start ?? 9 * 60;
    const duration = event?.duration ?? 60;
    return (start + duration) % (24 * 60);
  });
  const primaryDuration = durationBetween(form.start, end);

  const allowedDays =
    form.kind === "flexible" ? form.window?.days ?? ALL_DAYS : ALL_DAYS;

  function slotKey(day: number, start: number, endTime: number) {
    return `${day}-${start}-${endTime}`;
  }

  function usedSlotKeys() {
    return new Set([
      slotKey(form.day, form.start, end),
      ...extras.map((extra) => slotKey(extra.day, extra.start, extra.end)),
    ]);
  }

  function addDays(days: number[]) {
    const used = usedSlotKeys();
    const additions = days
      .filter((day) => allowedDays.includes(day))
      .filter((day) => !used.has(slotKey(day, form.start, end)))
      .map((day) => ({
        key: Math.random().toString(36).slice(2, 9),
        day,
        start: form.start,
        end,
      }));
    if (additions.length === 0) return;
    setExtras((current) => [...current, ...additions]);
    setError(null);
  }

  function addSlot() {
    const used = usedSlotKeys();
    const candidates = allowedDays.filter(
      (day) => !used.has(slotKey(day, form.start, end)),
    );
    if (candidates.length === 0) {
      setError(
        "Semua hari yang diizinkan sudah dipakai. Tambah hari lain di jendela geser atau ubah jam.",
      );
      return;
    }
    const day = candidates[0];
    setExtras((current) => [
      ...current,
      {
        key: Math.random().toString(36).slice(2, 9),
        day,
        start: form.start,
        end,
      },
    ]);
    setError(null);
  }

  function currentSlots() {
    const seen = new Set<string>();
    const slots: { day: number; start: number; end: number; duration: number }[] =
      [];
    for (const slot of [
      { day: form.day, start: form.start, end },
      ...extras.map((extra) => ({
        day: extra.day,
        start: extra.start,
        end: extra.end,
      })),
    ]) {
      const key = slotKey(slot.day, slot.start, slot.end);
      if (seen.has(key)) continue;
      seen.add(key);
      slots.push({ ...slot, duration: durationBetween(slot.start, slot.end) });
    }
    return slots;
  }

  const slots = currentSlots();
  const slotCount = slots.length;

  function update(patch: Partial<ScheduleEvent>) {
    setForm((current) => ({ ...current, ...patch }));
    setError(null);
  }

  function applyWorkShift(shift: WorkShift) {
    setForm((current) => {
      const autoTitle = `Kerja ${shift.label}`;
      const autoTitles = new Set(WORK_SHIFTS.map((item) => `Kerja ${item.label}`));
      const currentTitle = current.title.trim();
      const title =
        currentTitle === "" || autoTitles.has(currentTitle)
          ? autoTitle
          : current.title;

      return {
        ...current,
        category: "kerja",
        emoji: "💼",
        kind: "fixed",
        allowMove: false,
        title,
        start: shift.start,
      };
    });
    setEnd(shift.end);
    setError(null);
  }

  function setKind(kind: EventKind) {
    update({
      kind,
      allowMove: kind === "fixed" ? form.allowMove ?? true : form.allowMove,
      window:
        kind === "flexible"
          ? form.window ?? { days: ALL_DAYS, from: 6 * 60, to: 23 * 60 }
          : form.window,
    });
  }

  function toggleWindowDay(day: number) {
    const current = form.window?.days ?? ALL_DAYS;
    if (current.includes(day)) {
      if (current.length === 1) return;
      update({
        window: {
          days: current.filter((item) => item !== day),
          from: form.window?.from ?? 6 * 60,
          to: form.window?.to ?? 23 * 60,
        },
      });
      return;
    }
    update({
      window: {
        days: [...current, day].sort((a, b) => a - b),
        from: form.window?.from ?? 6 * 60,
        to: form.window?.to ?? 23 * 60,
      },
    });
  }

  function handleSubmit(submitEvent: React.FormEvent) {
    submitEvent.preventDefault();
    const title = form.title.trim();
    if (!title) {
      setError("Nama jadwal belum diisi.");
      return;
    }

    const window = form.window ?? { days: ALL_DAYS, from: 6 * 60, to: 23 * 60 };

    if (form.kind === "flexible") {
      if (window.days.length === 0) {
        setError("Pilih minimal satu hari untuk jendela jadwal.");
        return;
      }
      if (window.from >= window.to) {
        setError("Jendela jam tidak valid: jam mulai harus sebelum jam selesai.");
        return;
      }
    }

    for (const [index, slot] of slots.entries()) {
      const range = `${fmtTime(slot.start)}–${fmtTime(slot.end)}${
        slot.end <= slot.start ? " besok" : ""
      }`;
      const label =
        index === 0
          ? `Jadwal utama (${DAYS_SHORT[slot.day]} ${range})`
          : `Slot ${index + 1} (${DAYS_SHORT[slot.day]} ${range})`;

      if (slot.duration === 0) {
        setError(`${label}: jam selesai tidak boleh sama dengan jam mulai.`);
        return;
      }
      if (slot.duration > 720) {
        setError(`${label}: durasi lebih dari 12 jam. Cek jam mulai/selesai.`);
        return;
      }
      if (form.kind === "flexible") {
        if (!window.days.includes(slot.day)) {
          setError(`${label}: hari tidak termasuk jendela geser.`);
          return;
        }
        if (slot.duration > window.to - window.from) {
          setError(`${label}: durasi lebih panjang dari jendela jam.`);
          return;
        }
        if (
          slot.start < window.from ||
          slot.start + slot.duration > window.to
        ) {
          setError(
            `${label}: jam di luar jendela geser. Jadwal fleksibel harus selesai di hari yang sama.`,
          );
          return;
        }
      }
    }

    const base: ScheduleEvent = {
      ...form,
      title,
      allowMove: form.kind === "fixed" ? form.allowMove !== false : undefined,
      window:
        form.kind === "flexible"
          ? form.window ?? { days: ALL_DAYS, from: 6 * 60, to: 23 * 60 }
          : undefined,
    };

    onSave(
      slots.map((slot, index) => ({
        ...base,
        id: index === 0 ? id : `${id}-${index}`,
        day: slot.day,
        start: slot.start,
        duration: slot.duration,
      })),
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="event-modal-title"
        onClick={(clickEvent) => clickEvent.stopPropagation()}
        className="animate-sheet-up flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl border border-line bg-surface shadow-2xl sm:rounded-2xl"
      >
        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <header className="flex shrink-0 items-start justify-between gap-3 border-b border-line px-4 py-3.5 sm:px-5">
            <div>
              <h2
                id="event-modal-title"
                className="font-display text-lg font-extrabold leading-tight"
              >
                {event ? "Ubah jadwal" : "Tambah jadwal"}
              </h2>
              <p className="mt-0.5 text-xs font-semibold text-muted">
                {form.kind === "fixed"
                  ? "Jadwal tetap tidak ikut disusun rutin. AI hanya menggesernya jika terjadi bentrok."
                  : "Jadwal fleksibel boleh digeser AI agar tidak bentrok."}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="btn btn-ghost h-10 w-10 shrink-0 p-0 text-base"
              aria-label="Tutup"
            >
              ✕
            </button>
          </header>

          <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-5">
            <div className="flex gap-2">
              <div>
                <label className="label" htmlFor="event-emoji">
                  Ikon
                </label>
                <input
                  id="event-emoji"
                  value={form.emoji}
                  onChange={(inputEvent) =>
                    update({ emoji: inputEvent.target.value.slice(0, 4) })
                  }
                  className="field h-11 text-center text-lg"
                  style={{ width: 56 }}
                  maxLength={4}
                />
              </div>
              <div className="min-w-0 flex-1">
                <label className="label" htmlFor="event-title">
                  Nama jadwal
                </label>
                <input
                  id="event-title"
                  data-autofocus
                  value={form.title}
                  onChange={(inputEvent) => update({ title: inputEvent.target.value })}
                  placeholder="Contoh: Kuliah dadakan, ngegym, interview"
                  aria-invalid={Boolean(error) && !form.title.trim()}
                  className="field"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-1">
              {EMOJIS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => update({ emoji })}
                  aria-label={`Pilih ikon ${emoji}`}
                  aria-pressed={form.emoji === emoji}
                  className={`flex h-8 w-8 items-center justify-center rounded-lg border text-sm transition-colors ${
                    form.emoji === emoji
                      ? "border-primary bg-primary-soft"
                      : "border-transparent hover:border-line"
                  }`}
                >
                  {emoji}
                </button>
              ))}
            </div>

            <div>
              <p className="label">Kategori</p>
              <div className="flex flex-wrap gap-1.5">
                {CATEGORIES.map((category) => {
                  const meta = CATEGORY_META[category];
                  const active = form.category === category;
                  return (
                    <button
                      key={category}
                      type="button"
                      onClick={() => update({ category, emoji: meta.emoji })}
                      aria-pressed={active}
                      className={`flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-[12px] font-bold transition-colors ${
                        active
                          ? "border-primary bg-primary-soft text-primary"
                          : "border-line bg-surface text-ink-soft hover:border-line-strong"
                      }`}
                    >
                      <span
                        aria-hidden
                        className={`h-2 w-2 rounded-full ${meta.dot}`}
                      />
                      {meta.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <p className="label">Jenis jadwal</p>
                <div className="grid grid-cols-2 gap-1 rounded-xl bg-paper p-1">
                  {(
                    [
                      { kind: "fixed" as EventKind, label: "📌 Tetap", hint: "dikunci" },
                      {
                        kind: "flexible" as EventKind,
                        label: "🎯 Fleksibel",
                        hint: "bisa digeser",
                      },
                    ]
                  ).map((option) => (
                    <button
                      key={option.kind}
                      type="button"
                      onClick={() => setKind(option.kind)}
                      aria-pressed={form.kind === option.kind}
                      className={`rounded-lg px-2 py-1.5 text-center transition-colors ${
                        form.kind === option.kind
                          ? "bg-primary-soft text-primary shadow-sm"
                          : "text-muted hover:text-ink-soft"
                      }`}
                    >
                      <span className="block text-[12px] font-extrabold">
                        {option.label}
                      </span>
                      <span className="block text-[10px] font-semibold text-muted">
                        {option.hint}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="label">Prioritas</p>
                <div className="grid grid-cols-3 gap-1 rounded-xl bg-paper p-1">
                  {([1, 2, 3] as Priority[]).map((priority) => (
                    <button
                      key={priority}
                      type="button"
                      onClick={() => update({ priority })}
                      aria-pressed={form.priority === priority}
                      className={`rounded-lg px-1 py-1.5 text-center transition-colors ${
                        form.priority === priority
                          ? "bg-primary-soft text-primary shadow-sm"
                          : "text-muted hover:text-ink-soft"
                      }`}
                    >
                      <span className="block text-[10px] leading-none text-sosial-bar">
                        {PRIORITY_META[priority].stars}
                      </span>
                      <span className="mt-0.5 block text-[10px] font-bold">
                        {PRIORITY_META[priority].label}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {form.kind === "fixed" && (
              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-line bg-paper/70 p-3">
                <input
                  type="checkbox"
                  checked={form.allowMove !== false}
                  onChange={(inputEvent) =>
                    update({ allowMove: inputEvent.target.checked })
                  }
                  className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--color-pine)]"
                />
                <span className="min-w-0">
                  <span className="block text-[12px] font-extrabold">
                    Boleh digeser saat bentrok
                  </span>
                  <span className="mt-0.5 block text-[11px] font-semibold leading-snug text-muted">
                    Jika ada jadwal bertabrakan, AI boleh memindahkan blok ini
                    secara utuh dan menampilkan usulannya. Matikan untuk
                    mengunci sama sekali.
                  </span>
                </span>
              </label>
            )}

            <div>
              <p className="label">Hari</p>
              <div className="grid grid-cols-7 gap-1">
                {DAYS.map((day, index) => (
                  <button
                    key={day}
                    type="button"
                    onClick={() => update({ day: index })}
                    aria-pressed={form.day === index}
                    className={`h-11 rounded-lg border text-[11px] font-extrabold transition-colors ${
                      form.day === index
                        ? "border-primary bg-primary-soft text-primary"
                        : "border-line bg-surface text-ink-soft hover:border-line-strong"
                    }`}
                  >
                    {DAYS_SHORT[index]}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="event-start">
                  Mulai
                </label>
                <input
                  id="event-start"
                  type="time"
                  step={900}
                  value={fmtTime(form.start)}
                  onChange={(inputEvent) => {
                    const parsed = parseTime(inputEvent.target.value);
                    if (parsed !== null) update({ start: parsed });
                  }}
                  className="field tabular"
                />
              </div>
              <div>
                <label className="label" htmlFor="event-end">
                  Selesai
                </label>
                <input
                  id="event-end"
                  type="time"
                  step={900}
                  value={fmtTime(end)}
                  onChange={(inputEvent) => {
                    const parsed = parseTime(inputEvent.target.value);
                    if (parsed === null) return;
                    setEnd(parsed);
                    setError(null);
                  }}
                  className="field tabular"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-semibold text-muted">
              <span>
                Durasi{" "}
                {primaryDuration > 0 ? durationLabel(primaryDuration) : "—"}
              </span>
              {primaryDuration > 720 && (
                <span className="font-bold text-danger">Maksimal 12 jam</span>
              )}
              {primaryDuration > 0 && end <= form.start && (
                <span>· selesai {DAYS[(form.day + 1) % 7]}</span>
              )}
              <span className="ms-auto text-[10px]">
                Jam selesai lebih kecil dari jam mulai = shift malam.
              </span>
            </div>

            {form.category === "kerja" && (
              <div className="rounded-xl border border-kerja-line bg-kerja-soft/50 p-3">
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <p className="text-[12px] font-extrabold">Preset shift kerja</p>
                  <span className="text-[10px] font-semibold text-muted">
                    otomatis dikunci
                  </span>
                </div>
                <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                  {WORK_SHIFTS.map((shift) => {
                    const active =
                      form.kind === "fixed" &&
                      form.start === shift.start &&
                      end === shift.end;
                    return (
                      <button
                        key={shift.label}
                        type="button"
                        onClick={() => applyWorkShift(shift)}
                        aria-pressed={active}
                        className={`rounded-lg border px-2 py-1.5 text-left transition-colors ${
                          active
                            ? "border-primary bg-surface"
                            : "border-kerja-line bg-surface/70 hover:border-primary-line"
                        }`}
                      >
                        <span className="block text-[11px] font-extrabold">
                          {shift.label}
                        </span>
                        <span className="block text-[9.5px] font-semibold tabular text-muted">
                          {fmtTime(shift.start)}–{fmtTime(shift.end)}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <p className="mt-2 text-[10px] font-semibold leading-snug text-muted">
                  Shift kerja dikunci agar tidak dipindah AI. Centang “Boleh
                  digeser saat bentrok” di atas bila ingin bisa digeser saat
                  konflik.
                </p>
              </div>
            )}

            {!event && (
              <div className="rounded-xl border border-line bg-paper/70 p-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[12px] font-extrabold">
                      Tambah ke hari atau jam lain
                    </p>
                    <p className="mt-0.5 text-[10.5px] font-semibold leading-snug text-muted">
                      Untuk jadwal berulang, misal kerja Senin–Jumat. Durasi
                      mengikuti jadwal utama. Boleh melewati tengah malam
                      (shift malam); bagian setelah 24.00 tampil di hari
                      berikutnya.
                    </p>
                  </div>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => addDays([0, 1, 2, 3, 4])}
                      className="btn btn-secondary h-7 px-2 text-[10.5px]"
                    >
                      Senin–Jumat
                    </button>
                    <button
                      type="button"
                      onClick={() => addDays([0, 1, 2, 3, 4, 5, 6])}
                      className="btn btn-secondary h-7 px-2 text-[10.5px]"
                    >
                      Setiap hari
                    </button>
                  </div>
                </div>

                {extras.length > 0 && (
                  <div className="mt-2 space-y-1.5">
                    {extras.map((extra, index) => {
                      const duration = durationBetween(extra.start, extra.end);
                      const crossesMidnight =
                        duration > 0 && extra.end <= extra.start;

                      return (
                        <div key={extra.key}>
                          <div className="rounded-lg border border-line bg-surface p-1.5">
                            <div className="flex items-center gap-1.5">
                              <span className="w-4 shrink-0 text-center text-[10px] font-bold text-muted">
                                {index + 2}
                              </span>
                              <select
                                aria-label={`Hari slot ${index + 2}`}
                                value={extra.day}
                                onChange={(selectEvent) =>
                                  setExtras((current) =>
                                    current.map((item) =>
                                      item.key === extra.key
                                        ? {
                                            ...item,
                                            day: Number(selectEvent.target.value),
                                          }
                                        : item,
                                    ),
                                  )
                                }
                                className="field field-xs min-w-0 flex-1"
                              >
                                {DAYS.map((day, dayIndex) => (
                                  <option key={day} value={dayIndex}>
                                    {day}
                                  </option>
                                ))}
                              </select>
                              <button
                                type="button"
                                onClick={() =>
                                  setExtras((current) =>
                                    current.filter(
                                      (item) => item.key !== extra.key,
                                    ),
                                  )
                                }
                                aria-label={`Hapus slot ${index + 2}`}
                                className="btn btn-ghost h-8 w-7 shrink-0 p-0 text-xs"
                              >
                                ✕
                              </button>
                            </div>
                            <div className="mt-1 flex items-center gap-1.5">
                              <input
                                type="time"
                                step={900}
                                aria-label={`Jam mulai slot ${index + 2}`}
                                value={fmtTime(extra.start)}
                                onChange={(inputEvent) => {
                                  const parsed = parseTime(
                                    inputEvent.target.value,
                                  );
                                  if (parsed === null) return;
                                  setExtras((current) =>
                                    current.map((item) =>
                                      item.key === extra.key
                                        ? { ...item, start: parsed }
                                        : item,
                                    ),
                                  );
                                }}
                                className="field field-xs min-w-0 flex-1 tabular"
                              />
                              <span
                                aria-hidden
                                className="shrink-0 text-[10px] text-muted"
                              >
                                –
                              </span>
                              <input
                                type="time"
                                step={900}
                                aria-label={`Jam selesai slot ${index + 2}`}
                                value={fmtTime(extra.end)}
                                onChange={(inputEvent) => {
                                  const parsed = parseTime(
                                    inputEvent.target.value,
                                  );
                                  if (parsed === null) return;
                                  setExtras((current) =>
                                    current.map((item) =>
                                      item.key === extra.key
                                        ? { ...item, end: parsed }
                                        : item,
                                    ),
                                  );
                                }}
                                className="field field-xs min-w-0 flex-1 tabular"
                              />
                            </div>
                          </div>
                          {crossesMidnight && (
                            <p className="mt-0.5 text-[10px] font-semibold text-muted">
                              Berlanjut sampai {fmtTime(extra.end)} (
                              {DAYS[(extra.day + 1) % 7]}) — tampil di hari
                              berikutnya.
                            </p>
                          )}
                          {duration > 720 && (
                            <p className="mt-0.5 text-[10px] font-bold text-danger">
                              Durasi lebih dari 12 jam. Cek jam selesai.
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                <button
                  type="button"
                  onClick={addSlot}
                  className="btn btn-secondary mt-2 h-8 w-full text-[11px]"
                >
                  + Tambah hari/jam lain
                </button>

                {slotCount > 1 && (
                  <p className="mt-2 text-[11px] font-semibold text-muted">
                    {slotCount} jadwal akan dibuat:{" "}
                    <span className="tabular">
                      {slots
                        .map(
                          (slot) =>
                            `${DAYS_SHORT[slot.day]} ${fmtTime(
                              slot.start,
                            )}–${fmtTime(slot.end)}`,
                        )
                        .join(" · ")}
                    </span>
                  </p>
                )}
              </div>
            )}

            {form.kind === "flexible" && (
              <div className="rounded-xl border border-line bg-paper/70 p-3">
                <div className="flex flex-wrap items-baseline justify-between gap-1">
                  <p className="text-[12px] font-extrabold">Jendela geser</p>
                  <p className="text-[10px] font-semibold text-muted">
                    AI hanya menaruh jadwal di hari dan jam ini
                  </p>
                </div>

                <div className="mt-2 flex flex-wrap gap-1">
                  {DAYS.map((day, index) => {
                    const active = (form.window?.days ?? ALL_DAYS).includes(index);
                    return (
                      <button
                        key={day}
                        type="button"
                        onClick={() => toggleWindowDay(index)}
                        aria-pressed={active}
                        className={`h-7 rounded-full border px-2 text-[10px] font-extrabold transition-colors ${
                          active
                            ? "border-primary bg-primary-soft text-primary"
                            : "border-line bg-surface text-muted hover:border-line-strong"
                        }`}
                      >
                        {DAYS_SHORT[index]}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() =>
                      update({
                        window: { days: ALL_DAYS, from: 6 * 60, to: 23 * 60 },
                      })
                    }
                    className="h-7 rounded-full border border-line bg-surface px-2 text-[10px] font-bold text-muted hover:border-line-strong"
                  >
                    Semua hari
                  </button>
                </div>

                <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] font-bold text-ink-soft">
                  <span>Jam</span>
                  <input
                    type="time"
                    step={900}
                    aria-label="Jendela jam mulai"
                    value={fmtTime(form.window?.from ?? 6 * 60)}
                    onChange={(inputEvent) => {
                      const parsed = parseTime(inputEvent.target.value);
                      if (parsed === null) return;
                      update({
                        window: {
                          days: form.window?.days ?? ALL_DAYS,
                          from: parsed,
                          to: Math.max(
                            parsed + primaryDuration,
                            form.window?.to ?? 23 * 60,
                          ),
                        },
                      });
                    }}
                    className="field field-auto h-9 flex-none px-2 text-[12px] tabular"
                    style={{ width: 96 }}
                  />
                  <span>sampai</span>
                  <input
                    type="time"
                    step={900}
                    aria-label="Jendela jam selesai"
                    value={fmtTime(form.window?.to ?? 23 * 60)}
                    onChange={(inputEvent) => {
                      const parsed = parseTime(inputEvent.target.value);
                      if (parsed === null) return;
                      update({
                        window: {
                          days: form.window?.days ?? ALL_DAYS,
                          from: form.window?.from ?? 6 * 60,
                          to: parsed,
                        },
                      });
                    }}
                    className="field field-auto h-9 flex-none px-2 text-[12px] tabular"
                    style={{ width: 96 }}
                  />
                </div>
              </div>
            )}

            <div>
              <label className="label" htmlFor="event-note">
                Catatan <span className="font-semibold text-muted">(opsional)</span>
              </label>
              <input
                id="event-note"
                value={form.note ?? ""}
                onChange={(inputEvent) => update({ note: inputEvent.target.value })}
                placeholder="Contoh: bawa laptop, kelas pengganti dosen"
                className="field"
              />
            </div>

            {error && (
              <p
                role="alert"
                className="rounded-lg border border-danger-line bg-danger-soft px-3 py-2 text-xs font-bold text-danger"
              >
                {error}
              </p>
            )}
          </div>

          <footer className="flex shrink-0 flex-wrap items-center gap-2 border-t border-line bg-surface px-4 py-3 sm:px-5">
            <button type="submit" className="btn btn-primary">
              {event
                ? "Simpan perubahan"
                : slotCount > 1
                  ? `Tambah ${slotCount} jadwal & susun`
                  : "Tambah & susun ulang"}
            </button>
            <button type="button" onClick={onClose} className="btn btn-secondary">
              Batal
            </button>
            {event && (
              <button
                type="button"
                onClick={() => {
                  if (!confirmDelete) {
                    setConfirmDelete(true);
                    return;
                  }
                  onDelete(event.id);
                }}
                className="btn btn-danger ms-auto"
              >
                {confirmDelete ? "Yakin hapus?" : "Hapus jadwal"}
              </button>
            )}
          </footer>
        </form>
      </div>
    </div>
  );
}
