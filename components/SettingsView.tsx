"use client";

import { useEffect, useState } from "react";
import { usePlanner } from "@/lib/store";

export default function SettingsView() {
  const {
    events,
    hydrated,
    userEmail,
    syncError,
    restoreSeed,
  } = usePlanner();
  const [aiInfo, setAiInfo] = useState<{ ai: boolean; model?: string } | null>(
    null,
  );
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/recommend")
      .then((response) => response.json())
      .then((data: { ai?: boolean; model?: string }) =>
        setAiInfo({ ai: Boolean(data.ai), model: data.model }),
      )
      .catch(() => setAiInfo({ ai: false }));
  }, []);

  function handleReset() {
    if (
      events.length > 0 &&
      !window.confirm(
        "Ganti semua jadwal dengan contoh awal? Tindakan ini tidak bisa dibatalkan.",
      )
    ) {
      return;
    }
    restoreSeed();
    setNotice("Jadwal contoh dimuat.");
  }

  return (
    <div className="mx-auto max-w-[900px]">
      <div className="mb-4">
        <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-muted">
          Pengaturan
        </p>
        <h2 className="font-display text-xl font-extrabold leading-tight sm:text-2xl">
          Akun, data, dan AI
        </h2>
        <p className="mt-1 text-xs font-semibold text-muted">
          Cek status penyimpanan dan konfigurasi tanpa menyentuh jadwal.
        </p>
      </div>

        {notice && (
          <p className="mb-3 rounded-xl border border-pine-line bg-pine-soft px-3.5 py-2.5 text-[11.5px] font-bold text-pine-dark">
            {notice}
          </p>
        )}

        <div className="space-y-4">
          <section className="card p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[13px] font-extrabold">Akun & data</h2>
            </div>

            <dl className="mt-3 grid gap-2 text-[12px] sm:grid-cols-2">
              <div>
                <dt className="font-bold text-muted">Email</dt>
                <dd className="font-semibold text-ink-soft">
                  {userEmail || "Belum login"}
                </dd>
              </div>
              <div>
                <dt className="font-bold text-muted">Jumlah jadwal</dt>
                <dd className="font-semibold tabular text-ink-soft">
                  {hydrated ? events.length : "Memuat…"}
                </dd>
              </div>
            </dl>

            {syncError && (
              <div
                role="alert"
                className="mt-3 rounded-lg border border-danger-line bg-danger-soft px-3 py-2 text-[11.5px] font-bold text-danger"
              >
                <p>Sinkronisasi gagal.</p>
                <p className="mt-0.5 font-semibold">{syncError}</p>
              </div>
            )}

            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleReset}
                className="btn btn-secondary h-9 text-xs"
              >
                Muat contoh awal
              </button>
            </div>
          </section>

          <section className="card p-4 sm:p-5">
            <h2 className="text-[13px] font-extrabold">AI</h2>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span
                className={`chip ${aiInfo?.ai ? "bg-pine-soft text-pine-dark" : ""}`}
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
                {aiInfo === null
                  ? "Cek…"
                  : aiInfo.ai
                    ? "AI aktif"
                    : "Tanpa AI"}
              </span>
              {aiInfo?.model && (
                <span className="text-[11px] font-semibold text-muted">
                  Model: {aiInfo.model}
                </span>
              )}
            </div>
            <p className="mt-2 text-[11.5px] font-semibold leading-relaxed text-ink-soft">
              Atur <code>AI_API_KEY</code>, <code>AI_BASE_URL</code>, dan{" "}
              <code>AI_MODEL</code> di <code>.env.local</code>. Tanpa key, app
              memakai planner tanpa AI.
            </p>
          </section>

          <section className="rounded-xl border border-line bg-surface p-4">
            <h2 className="text-[11px] font-extrabold uppercase tracking-wider text-muted">
              Catatan data
            </h2>
            <p className="mt-1.5 text-[11.5px] font-semibold leading-relaxed text-ink-soft">
              Jadwal tersimpan untuk akunmu. Riwayat rekomendasi AI disimpan di{" "}
              <code>plan_runs</code> untuk evaluasi kualitas dan pengembangan
              preferensi.
            </p>
          </section>
        </div>
    </div>
  );
}
