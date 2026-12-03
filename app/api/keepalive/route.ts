import { NextResponse } from "next/server";

/**
 * Keepalive Supabase.
 *
 * Proyek Supabase free tier di-pause otomatis setelah ~7 hari tanpa aktivitas.
 * Route ini menyentuh REST API setiap kali dipanggil (lihat vercel.json → crons),
 * sehingga proyek tetap dihitung "aktif".
 *
 * Aman diakses tanpa autentikasi: hanya mengembalikan status, tanpa data pengguna.
 */
export const dynamic = "force-dynamic";
export const revalidate = 0;

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

export async function GET() {
  // Tanpa kredensial, tidak ada yang perlu dijaga: mode lokal.
  if (!SUPABASE_URL || !SUPABASE_KEY) {
    return NextResponse.json(
      { ok: false, reason: "supabase_not_configured" },
      { status: 200 },
    );
  }

  const started = Date.now();
  const target = `${SUPABASE_URL}/rest/v1/schedule_events?select=id&limit=1`;

  try {
    const res = await fetch(target, {
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`,
      },
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });

    const body = await res.text();
    // 200 = ada tabel (kosong/berisi), 401/403 = kunci ditolak,
    // 404 = tabel belum dibuat, 5xx = proyek sedang bangun.
    return NextResponse.json(
      {
        ok: res.ok,
        status: res.status,
        ms: Date.now() - started,
        hint:
          res.status === 404
            ? "tabel schedule_events belum ada — jalankan supabase/schema.sql"
            : undefined,
        sample: res.ok ? body.slice(0, 120) : undefined,
      },
      { status: 200 },
    );
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        reason: "fetch_failed",
        ms: Date.now() - started,
        error: err instanceof Error ? err.message : String(err),
      },
      { status: 200 },
    );
  }
}
