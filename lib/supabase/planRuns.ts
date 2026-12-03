import type { SupabaseClient } from "@supabase/supabase-js";
import type { PlanOption } from "../types";

interface PlanRunInput {
  instruction: string;
  source: "ai" | "local";
  model?: string | null;
  plans: PlanOption[];
}

export async function recordPlanRun(
  supabase: SupabaseClient,
  userId: string,
  input: PlanRunInput,
): Promise<{ id: string | null; error: string | null }> {
  const { data, error } = await supabase
    .from("plan_runs")
    .insert({
      user_id: userId,
      instruction: input.instruction.slice(0, 300),
      source: input.source,
      model: input.model ?? null,
      plans: input.plans,
    })
    .select("id")
    .single();

  if (error) return { id: null, error: error.message };
  return { id: (data as { id: string }).id, error: null };
}

export async function markPlanRunApplied(
  supabase: SupabaseClient,
  runId: string,
  planId: string,
): Promise<void> {
  await supabase
    .from("plan_runs")
    .update({ chosen_plan_id: planId, applied_at: new Date().toISOString() })
    .eq("id", runId);
}
