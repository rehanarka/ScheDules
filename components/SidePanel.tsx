"use client";

import { useState } from "react";
import PresetPanel from "./PresetPanel";
import { DAYS, fmtTime } from "@/lib/time";
import type { ConflictDetail } from "@/lib/planner";

interface QuickIntent {
  id: string;
  label: string;
  icon: string;
  instruction: string;
}

const QUICK_INTENTS: QuickIntent[] = [
  {
    id: "senggang",
    label: "Lebih senggang",
    icon: "🌤️",
    instruction:
      "Susun jadwal agar lebih senggang, terutama di sore hari. Beri jeda minimal 30 menit antar kegiatan berbeda dan hindari menaruh kegiatan non-wajib setelah pukul 16:00.",
  },
  {
    id: "pagi",
    label: "Pagi fokus",
    icon: "🌅",
    instruction:
      "Pindahkan kegiatan penting ke pagi hari, selesaikan pekerjaan lebih awal, dan jaga sore tetap longgar untuk istirahat.",
  },
  {
    id: "malam",
    label: "Bebas malam",
    icon: "🌙",
    instruction:
      "Hindari menaruh kegiatan setelah pukul 20:00, kecuali jadwal tetap yang wajib. Jangan membuat kegiatan baru di hari Minggu.",
  },
  {
    id: "pekan",
    label: "Akhir pekan",
    icon: "🏖️",
    instruction:
      "Jaga akhir pekan tetap longgar: hindari kegiatan baru di hari Minggu dan prioritaskan Sabtu pagi bila harus menambah kegiatan.",
  },
];

interface SidePanelProps {
  conflictDetails: ConflictDetail[];
  onAskAI: (instruction: string) => void;
  onNotify: (message: string) => void;
  onRestoreSeed: () => void;
}

export default function SidePanel({
  conflictDetails,
  onAskAI,
  onNotify,
  onRestoreSeed,
}: SidePanelProps) {
  const [prompt, setPrompt] = useState("");

  function sendPrompt() {
    const value = prompt.trim();
    if (!value) return;
    onAskAI(value);
  }

  return (
    <aside className="scroll-thin flex min-w-0 flex-col gap-3 lg:sticky lg:top-0 lg:max-h-[calc(68vh+52px)] lg:overflow-y-auto lg:pr-1">
      <section className="card p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[13px] font-extrabold">Minta AI</h2>
          <span className="chip bg-pine-soft text-pine-dark">✨ Custom</span>
        </div>
        <p className="mt-1 text-[11.5px] font-semibold leading-snug text-muted">
          Tulis permintaan bebas. AI bisa menggeser atau menghapus jadwal, lalu
          menampilkan opsinya dulu.
        </p>

        <label htmlFor="custom-prompt" className="sr-only">
          Permintaan untuk AI
        </label>
        <textarea
          id="custom-prompt"
          value={prompt}
          onChange={(inputEvent) => setPrompt(inputEvent.target.value)}
          onKeyDown={(keyEvent) => {
            if (
              keyEvent.key === "Enter" &&
              !keyEvent.shiftKey &&
              !keyEvent.nativeEvent.isComposing
            ) {
              keyEvent.preventDefault();
              sendPrompt();
            }
          }}
          rows={3}
          placeholder="Kosongkan jadwal saya hari Kamis di jam 13.00"
          className="field mt-2 min-h-[76px] w-full resize-none text-[12.5px] leading-snug"
        />

        <button
          type="button"
          onClick={sendPrompt}
          disabled={!prompt.trim()}
          className="btn btn-primary mt-2 w-full disabled:cursor-not-allowed disabled:opacity-50"
        >
          Kirim ke AI
        </button>
        <p className="mt-1.5 text-[10px] font-semibold text-muted">
          Enter untuk mengirim, Shift+Enter untuk baris baru. Perubahan baru
          diterapkan setelah kamu pilih opsi.
        </p>

        <div className="mt-3 border-t border-line pt-2.5">
          <p className="text-[10px] font-extrabold uppercase tracking-wider text-muted">
            Arahan cepat
          </p>
          <div className="mt-1.5 flex flex-wrap gap-1">
            {QUICK_INTENTS.map((intent) => (
              <button
                key={intent.id}
                type="button"
                onClick={() => setPrompt(intent.instruction)}
                className="flex h-7 items-center gap-1 rounded-full border border-line bg-surface px-2 text-[10.5px] font-bold text-ink-soft transition-colors hover:border-line-strong hover:bg-paper"
                title="Isi kolom dengan arahan ini"
              >
                <span aria-hidden>{intent.icon}</span>
                {intent.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      <PresetPanel onNotify={onNotify} />

      {conflictDetails.length > 0 && (
        <section className="rounded-xl border border-danger-line bg-danger-soft p-3">
          <p className="flex items-center gap-1.5 text-[12px] font-extrabold text-danger">
            <span aria-hidden>⚠</span> {conflictDetails.length} bentrok
          </p>
          <ul className="mt-1 space-y-0.5 text-[10.5px] font-semibold leading-snug text-ink-soft">
            {conflictDetails.slice(0, 3).map((detail, index) => (
              <li key={`${detail.a.id}-${detail.b.id}-${index}`}>
                {DAYS[detail.day]} {fmtTime(detail.start)}–{fmtTime(detail.end)}:{" "}
                {detail.a.title} ↔ {detail.b.title}
              </li>
            ))}
          </ul>
          {conflictDetails.length > 3 && (
            <p className="mt-0.5 text-[10px] font-semibold text-muted">
              +{conflictDetails.length - 3} bentrok lainnya
            </p>
          )}
          <p className="mt-1.5 text-[11px] font-semibold leading-snug text-ink-soft">
            AI akan menggeser jadwal fleksibel dulu, lalu blok tetap yang boleh
            digeser bila perlu.
          </p>
          <button
            type="button"
            onClick={() =>
              onAskAI(
                "Selesaikan semua bentrok. Geser jadwal fleksibel lebih dulu; pindahkan jadwal tetap hanya bila perlu dan diizinkan, dengan pergeseran sekecil mungkin dan durasi tetap.",
              )
            }
            className="btn btn-secondary mt-2 h-8 w-full border-danger-line text-[11px] text-danger"
          >
            Rapikan bentrok
          </button>
        </section>
      )}

      <button
        type="button"
        onClick={onRestoreSeed}
        className="self-start px-1 text-[11px] font-bold text-muted underline decoration-line-strong underline-offset-2 hover:text-ink-soft"
      >
        Reset ke contoh awal
      </button>
    </aside>
  );
}
