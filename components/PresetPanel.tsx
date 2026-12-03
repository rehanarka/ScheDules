"use client";

import { useState } from "react";
import { usePlanner } from "@/lib/store";

export default function PresetPanel({
  onNotify,
}: {
  onNotify: (message: string) => void;
}) {
  const {
    events,
    presets,
    hydrated,
    savePreset,
    deletePreset,
    applyPreset,
  } = usePlanner();
  const [name, setName] = useState("");

  if (!hydrated) return null;

  function handleSave(submitEvent: React.FormEvent) {
    submitEvent.preventDefault();
    const value = name.trim();
    if (!value) return;
    if (events.length === 0) {
      onNotify("Belum ada jadwal untuk disimpan.");
      return;
    }
    savePreset(value);
    setName("");
    onNotify(`Preset "${value}" disimpan.`);
  }

  function handleLoad(id: string) {
    const preset = presets.find((item) => item.id === id);
    if (!preset) return;
    if (
      events.length > 0 &&
      !window.confirm(
        `Muat preset "${preset.name}"? Jadwal saat ini akan diganti.`,
      )
    ) {
      return;
    }
    applyPreset(id);
    onNotify(`Preset "${preset.name}" dimuat.`);
  }

  function handleDelete(id: string) {
    const preset = presets.find((item) => item.id === id);
    if (!preset) return;
    if (!window.confirm(`Hapus preset "${preset.name}"?`)) return;
    deletePreset(id);
    onNotify("Preset dihapus.");
  }

  return (
    <section className="card p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[13px] font-extrabold">Preset jadwal</h2>
        <span className="rounded-full bg-paper px-2 py-0.5 text-[10px] font-bold tabular text-muted">
          {presets.length}
        </span>
      </div>
      <p className="mt-1 text-[11.5px] font-semibold leading-snug text-muted">
        Simpan susunan minggu ini sebagai template, lalu muat kapan saja.
        Tersimpan di browser ini.
      </p>

      <form onSubmit={handleSave} className="mt-2 flex gap-1.5">
        <label htmlFor="preset-name" className="sr-only">
          Nama preset
        </label>
        <input
          id="preset-name"
          value={name}
          onChange={(inputEvent) => setName(inputEvent.target.value)}
          placeholder="cth. Jadwal kerja normal"
          className="field h-9 min-w-0 flex-1 text-[12px]"
        />
        <button
          type="submit"
          disabled={!name.trim() || events.length === 0}
          className="btn btn-primary h-9 px-3 text-[11px] disabled:cursor-not-allowed disabled:opacity-50"
        >
          Simpan
        </button>
      </form>

      {events.length === 0 && (
        <p className="mt-1.5 text-[10px] font-semibold text-muted">
          Tambah jadwal dulu sebelum menyimpan preset.
        </p>
      )}

      {presets.length > 0 && (
        <ul className="mt-2 space-y-1.5">
          {presets.map((preset) => (
            <li
              key={preset.id}
              className="rounded-lg border border-line bg-paper/60 p-2"
            >
              <p className="truncate text-[12px] font-extrabold">
                {preset.name}
              </p>
              <p className="text-[10px] font-semibold text-muted tabular">
                {preset.events.length} jadwal ·{" "}
                {new Date(preset.createdAt).toLocaleDateString("id-ID", {
                  day: "numeric",
                  month: "short",
                })}
              </p>
              <div className="mt-1.5 flex gap-1">
                <button
                  type="button"
                  onClick={() => handleLoad(preset.id)}
                  className="btn btn-secondary h-7 flex-1 px-2 text-[10px]"
                >
                  Muat
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(preset.id)}
                  aria-label={`Hapus preset ${preset.name}`}
                  className="btn btn-ghost h-7 px-2 text-[10px]"
                >
                  Hapus
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
