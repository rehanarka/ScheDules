import { redirect } from "next/navigation";
import AppShell from "@/components/AppShell";
import { PlannerProvider } from "@/lib/store";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (!isSupabaseConfigured) {
    return (
      <PlannerProvider>
        <AppShell>{children}</AppShell>
      </PlannerProvider>
    );
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  return (
    <PlannerProvider userId={user.id} userEmail={user.email ?? null}>
      <AppShell>{children}</AppShell>
    </PlannerProvider>
  );
}
