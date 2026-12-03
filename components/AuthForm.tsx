"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

type Mode = "signin" | "signup";

export default function AuthForm() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setNotice(null);

    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setError("Supabase belum dikonfigurasi.");
      return;
    }

    if (!email.trim() || !password) {
      setError("Isi email dan kata sandi.");
      return;
    }
    if (mode === "signup" && password.length < 6) {
      setError("Kata sandi minimal 6 karakter.");
      return;
    }

    setLoading(true);

    if (mode === "signup") {
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
      });
      setLoading(false);

      if (signUpError) {
        setError(signUpError.message);
        return;
      }
      if (data.session) {
        router.replace("/");
        router.refresh();
        return;
      }
      setNotice(
        "Akun dibuat. Cek email untuk konfirmasi, lalu masuk kembali.",
      );
      setMode("signin");
      return;
    }

    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    setLoading(false);

    if (signInError) {
      setError(
        signInError.message === "Email not confirmed"
          ? "Email belum dikonfirmasi. Cek inbox kamu dulu."
          : signInError.message,
      );
      return;
    }

    router.replace("/");
    router.refresh();
  }

  return (
    <div className="card w-full max-w-md p-5 sm:p-6">
      <div className="flex gap-1 rounded-xl bg-paper p-1">
        {(
          [
            { id: "signin" as Mode, label: "Masuk" },
            { id: "signup" as Mode, label: "Buat akun" },
          ]
        ).map((option) => (
          <button
            key={option.id}
            type="button"
            onClick={() => {
              setMode(option.id);
              setError(null);
              setNotice(null);
            }}
            aria-pressed={mode === option.id}
            className={`h-9 flex-1 rounded-lg text-[12px] font-extrabold transition-colors ${
              mode === option.id
                ? "bg-surface text-primary shadow-sm"
                : "text-muted hover:text-ink-soft"
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="mt-4 space-y-3">
        <div>
          <label className="label" htmlFor="auth-email">
            Email
          </label>
          <input
            id="auth-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="nama@email.com"
            className="field"
            required
          />
        </div>

        <div>
          <label className="label" htmlFor="auth-password">
            Kata sandi
          </label>
          <input
            id="auth-password"
            type="password"
            autoComplete={mode === "signup" ? "new-password" : "current-password"}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder={mode === "signup" ? "Minimal 6 karakter" : "Kata sandi"}
            className="field"
            required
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
        {notice && (
          <p className="rounded-lg border border-pine-line bg-pine-soft px-3 py-2 text-xs font-bold text-pine-dark">
            {notice}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="btn btn-primary w-full disabled:opacity-60"
        >
          {loading
            ? "Memproses…"
            : mode === "signup"
              ? "Buat akun"
              : "Masuk"}
        </button>
      </form>

      <p className="mt-3 text-center text-[11px] font-semibold text-muted">
        Data jadwal disimpan per akun dan dilindungi Row Level Security.
      </p>
    </div>
  );
}
