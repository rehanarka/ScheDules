"use client";

import { useRouter } from "next/navigation";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

export default function UserMenu({ email }: { email: string }) {
  const router = useRouter();

  async function signOut() {
    const supabase = getSupabaseBrowserClient();
    await supabase?.auth.signOut();
    router.replace("/login");
    router.refresh();
  }

  return (
    <div className="flex min-w-0 items-center gap-1.5">
      <span
        className="chip hidden max-w-[190px] sm:inline-flex"
        title={email}
      >
        <span aria-hidden>👤</span>
        <span className="truncate">{email}</span>
      </span>
      <button
        type="button"
        onClick={signOut}
        className="btn btn-ghost h-7 px-2 text-[11px]"
      >
        Keluar
      </button>
    </div>
  );
}
