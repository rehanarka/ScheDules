"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type {
  NewEventInput,
  NewTaskInput,
  Placement,
  ScheduleEvent,
  SchedulePreset,
  Task,
} from "./types";
import { CATEGORY_META } from "./types";
import { SEED_EVENTS } from "./seed";
import { getSupabaseBrowserClient } from "./supabase/client";
import { fetchScheduleEvents, syncScheduleEvents } from "./supabase/events";
import { friendlySyncError } from "./supabase/errors";

const STORAGE_KEY = "jadwalin.v1";
const PRESET_KEY = "jadwalin.presets.v1";
const TASK_KEY = "jadwalin.tasks.v1";

function makeEventId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `ev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function readStoredEvents(): ScheduleEvent[] | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { events?: unknown };
    if (!Array.isArray(parsed.events)) return null;
    return parsed.events as ScheduleEvent[];
  } catch {
    return null;
  }
}

function readStoredPresets(): SchedulePreset[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(PRESET_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as { presets?: unknown };
    return Array.isArray(parsed.presets)
      ? (parsed.presets as SchedulePreset[])
      : [];
  } catch {
    return [];
  }
}

function copyEvents(events: ScheduleEvent[]): ScheduleEvent[] {
  return events.map((event) => ({
    ...event,
    window: event.window
      ? { ...event.window, days: [...event.window.days] }
      : undefined,
  }));
}

function readStoredTasks(): Task[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(TASK_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as { tasks?: unknown };
    if (!Array.isArray(parsed.tasks)) return [];
    return (parsed.tasks as Task[]).map((task) => ({
      ...task,
      category: task.category ?? "lainnya",
    }));
  } catch {
    return [];
  }
}

interface PlannerContextValue {
  events: ScheduleEvent[];
  presets: SchedulePreset[];
  tasks: Task[];
  hydrated: boolean;
  cloud: boolean;
  userId: string | null;
  userEmail: string | null;
  syncError: string | null;
  addEvents: (events: ScheduleEvent[]) => void;
  updateEvent: (event: ScheduleEvent) => void;
  removeEvent: (id: string) => void;
  clearEvents: () => void;
  applyPlan: (
    placements: Placement[],
    removeIds?: string[],
    added?: NewEventInput[],
  ) => void;
  savePreset: (name: string) => void;
  deletePreset: (id: string) => void;
  applyPreset: (id: string) => void;
  addTask: (task: NewTaskInput) => void;
  toggleTask: (id: string) => void;
  deleteTask: (id: string) => void;
  scheduleTask: (id: string, day: number, start: number) => void;
  unscheduleTask: (id: string) => void;
  restoreSeed: () => void;
}

const PlannerContext = createContext<PlannerContextValue | null>(null);

export function PlannerProvider({
  children,
  userId = null,
  userEmail = null,
}: {
  children: ReactNode;
  userId?: string | null;
  userEmail?: string | null;
}) {
  const cloud = Boolean(userId);
  const [events, setEvents] = useState<ScheduleEvent[]>(
    cloud ? [] : SEED_EVENTS,
  );
  const [presets, setPresets] = useState<SchedulePreset[]>([]);
  const [presetsLoaded, setPresetsLoaded] = useState(false);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [tasksLoaded, setTasksLoaded] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const lastSynced = useRef<string>("");
  const saveTimer = useRef<number | null>(null);

  useEffect(() => {
    setPresets(readStoredPresets());
    setPresetsLoaded(true);
  }, []);

  useEffect(() => {
    setTasks(readStoredTasks());
    setTasksLoaded(true);
  }, []);

  useEffect(() => {
    if (!presetsLoaded) return;
    try {
      window.localStorage.setItem(PRESET_KEY, JSON.stringify({ presets }));
    } catch {
      // abaikan
    }
  }, [presets, presetsLoaded]);

  useEffect(() => {
    if (!tasksLoaded) return;
    try {
      window.localStorage.setItem(TASK_KEY, JSON.stringify({ tasks }));
    } catch {
      // abaikan
    }
  }, [tasks, tasksLoaded]);

  useEffect(() => {
    if (!hydrated || !tasksLoaded) return;
    const eventIds = new Set(events.map((event) => event.id));
    setTasks((current) => {
      let changed = false;
      const next = current.map((task) => {
        if (task.scheduledEventId && !eventIds.has(task.scheduledEventId)) {
          changed = true;
          return {
            ...task,
            scheduledEventId: undefined,
            scheduledDay: undefined,
            scheduledStart: undefined,
          };
        }
        return task;
      });
      return changed ? next : current;
    });
  }, [events, hydrated, tasksLoaded]);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      if (cloud && userId) {
        const supabase = getSupabaseBrowserClient();
        if (!supabase) {
          setSyncError("Supabase belum dikonfigurasi dengan benar.");
          setHydrated(true);
          return;
        }
        const result = await fetchScheduleEvents(supabase, userId);
        if (cancelled) return;
        if (result.error) setSyncError(friendlySyncError(result.error));
        setEvents(result.events);
        lastSynced.current = JSON.stringify(result.events);
        setHydrated(true);
        return;
      }

      const stored = readStoredEvents();
      if (cancelled) return;
      if (stored) setEvents(stored);
      setHydrated(true);
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [cloud, userId]);

  useEffect(() => {
    if (!hydrated || cloud) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ events }));
    } catch {
      // localStorage bisa penuh / dimatikan, abaikan saja.
    }
  }, [events, hydrated, cloud]);

  useEffect(() => {
    if (!hydrated || !cloud || !userId) return;

    const serialized = JSON.stringify(events);
    if (serialized === lastSynced.current) return;

    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(async () => {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) return;
      const result = await syncScheduleEvents(supabase, userId, events);
      if (result.error) {
        setSyncError(friendlySyncError(result.error));
        return;
      }
      lastSynced.current = serialized;
      setSyncError(null);
    }, 600);

    return () => {
      if (saveTimer.current) window.clearTimeout(saveTimer.current);
    };
  }, [events, hydrated, cloud, userId]);

  const addEvents = useCallback((incoming: ScheduleEvent[]) => {
    if (incoming.length === 0) return;
    setEvents((current) => [...current, ...incoming]);
  }, []);

  const updateEvent = useCallback((event: ScheduleEvent) => {
    setEvents((current) =>
      current.map((item) => (item.id === event.id ? event : item)),
    );
  }, []);

  const removeEvent = useCallback((id: string) => {
    setEvents((current) => current.filter((item) => item.id !== id));
  }, []);

  const clearEvents = useCallback(() => setEvents([]), []);

  const applyPlan = useCallback(
    (
      placements: Placement[],
      removeIds: string[] = [],
      added: NewEventInput[] = [],
    ) => {
      const removeSet = new Set(removeIds);
      const byId = new Map(
        placements.map((placement) => [placement.id, placement]),
      );
      const created: ScheduleEvent[] = added.map((item) => ({
        ...item,
        id: makeEventId(),
        priority: item.priority ?? 2,
      }));

      setEvents((current) => {
        const next = current
          .filter((event) => !removeSet.has(event.id))
          .map((event) => {
            if (event.kind === "fixed" && event.allowMove === false) return event;
            const placement = byId.get(event.id);
            if (!placement) return event;
            if (placement.day === event.day && placement.start === event.start) {
              return event;
            }
            return { ...event, day: placement.day, start: placement.start };
          });

        return created.length > 0 ? [...next, ...created] : next;
      });
    },
    [],
  );

  const savePreset = useCallback(
    (name: string) => {
      if (events.length === 0) return;
      const preset: SchedulePreset = {
        id: `preset-${Date.now().toString(36)}-${Math.random()
          .toString(36)
          .slice(2, 7)}`,
        name: name.trim() || "Preset tanpa nama",
        createdAt: new Date().toISOString(),
        events: copyEvents(events),
      };
      setPresets((current) => [preset, ...current]);
    },
    [events],
  );

  const deletePreset = useCallback((id: string) => {
    setPresets((current) => current.filter((preset) => preset.id !== id));
  }, []);

  const applyPreset = useCallback(
    (id: string) => {
      const preset = presets.find((item) => item.id === id);
      if (!preset) return;
      setEvents(
        copyEvents(preset.events).map((event) => ({
          ...event,
          id: makeEventId(),
        })),
      );
    },
    [presets],
  );

  const addTask = useCallback((input: NewTaskInput) => {
    const task: Task = {
      ...input,
      id: makeEventId(),
      createdAt: new Date().toISOString(),
      done: false,
    };
    setTasks((current) => [task, ...current]);
  }, []);

  const toggleTask = useCallback(
    (id: string) => {
      const task = tasks.find((item) => item.id === id);
      if (!task) return;

      if (task.done) {
        setTasks((current) =>
          current.map((item) =>
            item.id === id ? { ...item, done: false } : item,
          ),
        );
        return;
      }

      if (task.scheduledEventId) {
        setEvents((current) =>
          current.filter((event) => event.id !== task.scheduledEventId),
        );
      }
      setTasks((current) =>
        current.map((item) =>
          item.id === id
            ? {
                ...item,
                done: true,
                scheduledEventId: undefined,
                scheduledDay: undefined,
                scheduledStart: undefined,
              }
            : item,
        ),
      );
    },
    [tasks],
  );

  const deleteTask = useCallback(
    (id: string) => {
      const task = tasks.find((item) => item.id === id);
      if (!task) return;
      if (task.scheduledEventId) {
        setEvents((current) =>
          current.filter((event) => event.id !== task.scheduledEventId),
        );
      }
      setTasks((current) => current.filter((item) => item.id !== id));
    },
    [tasks],
  );

  const scheduleTask = useCallback(
    (id: string, day: number, start: number) => {
      const task = tasks.find((item) => item.id === id);
      const alreadyScheduled = Boolean(
        task?.scheduledEventId &&
          events.some((event) => event.id === task.scheduledEventId),
      );
      if (!task || task.done || alreadyScheduled) return;

      const duration = Math.max(15, task.estimateMinutes);
      if (start < 0 || start + duration > 24 * 60) return;

      const eventId = makeEventId();
      const meta = CATEGORY_META[task.category] ?? CATEGORY_META.lainnya;
      setEvents((current) => [
        ...current,
        {
          id: eventId,
          title: task.title,
          category: task.category,
          emoji: meta.emoji,
          day,
          start,
          duration,
          kind: "flexible",
          priority: task.priority,
          note: "Dari daftar task",
        },
      ]);
      setTasks((current) =>
        current.map((item) =>
          item.id === id
            ? {
                ...item,
                scheduledEventId: eventId,
                scheduledDay: day,
                scheduledStart: start,
              }
            : item,
        ),
      );
    },
    [tasks, events],
  );

  const unscheduleTask = useCallback(
    (id: string) => {
      const task = tasks.find((item) => item.id === id);
      if (!task) return;
      if (task.scheduledEventId) {
        setEvents((current) =>
          current.filter((event) => event.id !== task.scheduledEventId),
        );
      }
      setTasks((current) =>
        current.map((item) =>
          item.id === id
            ? {
                ...item,
                scheduledEventId: undefined,
                scheduledDay: undefined,
                scheduledStart: undefined,
              }
            : item,
        ),
      );
    },
    [tasks],
  );

  const restoreSeed = useCallback(() => setEvents(SEED_EVENTS), []);

  const value = useMemo<PlannerContextValue>(
    () => ({
      events,
      presets,
      tasks,
      hydrated,
      cloud,
      userId,
      userEmail,
      syncError,
      addEvents,
      updateEvent,
      removeEvent,
      clearEvents,
      applyPlan,
      savePreset,
      deletePreset,
      applyPreset,
      addTask,
      toggleTask,
      deleteTask,
      scheduleTask,
      unscheduleTask,
      restoreSeed,
    }),
    [
      events,
      presets,
      tasks,
      hydrated,
      cloud,
      userId,
      userEmail,
      syncError,
      addEvents,
      updateEvent,
      removeEvent,
      clearEvents,
      applyPlan,
      savePreset,
      deletePreset,
      applyPreset,
      addTask,
      toggleTask,
      deleteTask,
      scheduleTask,
      unscheduleTask,
      restoreSeed,
    ],
  );

  return <PlannerContext.Provider value={value}>{children}</PlannerContext.Provider>;
}

export function usePlanner(): PlannerContextValue {
  const context = useContext(PlannerContext);
  if (!context) throw new Error("usePlanner harus dipakai di dalam PlannerProvider");
  return context;
}
