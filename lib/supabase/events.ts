import type { SupabaseClient } from "@supabase/supabase-js";
import type { ScheduleEvent } from "../types";

interface EventRow {
  id: string;
  title: string;
  category: ScheduleEvent["category"];
  emoji: string;
  day: number;
  start_minute: number;
  duration: number;
  kind: ScheduleEvent["kind"];
  allow_move: boolean;
  priority: ScheduleEvent["priority"];
  window_days: number[] | null;
  window_from: number | null;
  window_to: number | null;
  note: string | null;
}

function rowToEvent(row: EventRow): ScheduleEvent {
  const window =
    Array.isArray(row.window_days) &&
    row.window_from !== null &&
    row.window_to !== null
      ? {
          days: row.window_days,
          from: row.window_from,
          to: row.window_to,
        }
      : undefined;

  return {
    id: row.id,
    title: row.title,
    category: row.category,
    emoji: row.emoji,
    day: row.day,
    start: row.start_minute,
    duration: row.duration,
    kind: row.kind,
    allowMove: row.kind === "fixed" ? row.allow_move : undefined,
    priority: row.priority,
    window,
    note: row.note ?? undefined,
  };
}

function eventToRow(event: ScheduleEvent, userId: string) {
  return {
    id: event.id,
    user_id: userId,
    title: event.title,
    category: event.category,
    emoji: event.emoji,
    day: event.day,
    start_minute: event.start,
    duration: event.duration,
    kind: event.kind,
    allow_move: event.allowMove !== false,
    priority: event.priority,
    window_days: event.window?.days ?? null,
    window_from: event.window?.from ?? null,
    window_to: event.window?.to ?? null,
    note: event.note ?? null,
  };
}

export async function fetchScheduleEvents(
  supabase: SupabaseClient,
  userId: string,
): Promise<{ events: ScheduleEvent[]; error: string | null }> {
  const { data, error } = await supabase
    .from("schedule_events")
    .select("*")
    .eq("user_id", userId)
    .order("day", { ascending: true })
    .order("start_minute", { ascending: true });

  if (error) return { events: [], error: error.message };
  return {
    events: ((data ?? []) as EventRow[]).map(rowToEvent),
    error: null,
  };
}

export async function syncScheduleEvents(
  supabase: SupabaseClient,
  userId: string,
  events: ScheduleEvent[],
): Promise<{ error: string | null }> {
  if (events.length > 0) {
    const { error } = await supabase
      .from("schedule_events")
      .upsert(events.map((event) => eventToRow(event, userId)), {
        onConflict: "user_id,id",
      });
    if (error) return { error: error.message };
  }

  const { data: existing, error: selectError } = await supabase
    .from("schedule_events")
    .select("id")
    .eq("user_id", userId);

  if (selectError) return { error: selectError.message };

  const currentIds = new Set(events.map((event) => event.id));
  const toDelete = ((existing ?? []) as { id: string }[])
    .map((row) => row.id)
    .filter((id) => !currentIds.has(id));

  if (toDelete.length > 0) {
    const { error } = await supabase
      .from("schedule_events")
      .delete()
      .eq("user_id", userId)
      .in("id", toDelete);
    if (error) return { error: error.message };
  }

  return { error: null };
}
