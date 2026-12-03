import Link from "next/link";
import { redirect } from "next/navigation";
import AuthForm from "@/components/AuthForm";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata = {
  title: "Masuk — Jadwalin",
};

function SetupNotice() {
  return (
    <main className="paper-bg flex min-h-screen items-center justify-center px-4 py-10">
      <div className="card w-full max-w-lg p-5 sm:p-6">
        <div className="flex items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-pine-line bg-pine-soft text-lg">
            🗓️
          </span>
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-muted">
              Jadwalin
            </p>
            <h1 className="font-display text-xl font-extrabold leading-tight">
              Supabase belum diatur
            </h1>
          </div>
        </div>

        <p className="mt-3 text-[12.5px] font-semibold leading-relaxed text-ink-soft">
          Aplikasi masih bisa dipakai dalam mode lokal. Untuk menyimpan jadwal
          per akun, isi dua variabel ini di <code>.env.local</code>, lalu
          restart dev server:
        </p>

        <pre className="mt-3 overflow-x-auto rounded-xl bg-ink px-3 py-3 text-[11px] leading-relaxed text-white">
          {`NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGci...`}
        </pre>

        <ol className="mt-3 space-y-1.5 text-[12px] font-semibold text-ink-soft">
          <li>1. Buat project gratis di supabase.com.</li>
          <li>
            2. Jalankan <code>supabase/schema.sql</code> di SQL Editor.
          </li>
          <li>3. Aktifkan provider Email di Authentication → Providers.</li>
          <li>4. Salin Project URL dan anon key ke .env.local.</li>
        </ol>

        <div className="mt-4 flex flex-wrap gap-2">
          <Link href="/" className="btn btn-primary">
            Lanjut mode lokal
          </Link>
          <a
            href="https://supabase.com/dashboard"
            target="_blank"
            rel="noreferrer"
            className="btn btn-secondary"
          >
            Buka Supabase
          </a>
        </div>
      </div>
    </main>
  );
}

export default async function LoginPage() {
  if (!isSupabaseConfigured) return <SetupNotice />;

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) redirect("/");

  return (
    <main className="paper-bg flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-4 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-pine-line bg-pine-soft text-2xl">
            🗓️
          </span>
          <h1 className="mt-2 font-display text-2xl font-extrabold">Jadwalin</h1>
          <p className="mt-0.5 text-xs font-semibold text-muted">
            Masuk untuk menyimpan jadwal di cloud, aman per akun.
          </p>
        </div>

        <AuthForm />
      </div>
    </main>
  );
}
