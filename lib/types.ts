export type Category =
  | "kerja"
  | "kuliah"
  | "olahraga"
  | "istirahat"
  | "sosial"
  | "lainnya";

export type EventKind = "fixed" | "flexible";
export type Priority = 1 | 2 | 3;

export interface ScheduleWindow {
  days: number[];
  from: number;
  to: number;
}

export interface ScheduleEvent {
  id: string;
  title: string;
  category: Category;
  emoji: string;
  day: number;
  start: number;
  duration: number;
  kind: EventKind;
  allowMove?: boolean;
  priority: Priority;
  window?: ScheduleWindow;
  note?: string;
}

export interface SchedulePreset {
  id: string;
  name: string;
  createdAt: string;
  events: ScheduleEvent[];
}

export type TaskPriority = 1 | 2 | 3;

export interface Task {
  id: string;
  title: string;
  notes?: string;
  dueDate: string;
  category: Category;
  priority: TaskPriority;
  estimateMinutes: number;
  done: boolean;
  createdAt: string;
  scheduledEventId?: string;
  scheduledDay?: number;
  scheduledStart?: number;
}

export type NewTaskInput = Omit<
  Task,
  | "id"
  | "createdAt"
  | "done"
  | "scheduledEventId"
  | "scheduledDay"
  | "scheduledStart"
>;

export interface Placement {
  id: string;
  day: number;
  start: number;
  note?: string;
}

export interface NewEventInput {
  title: string;
  emoji: string;
  category: Category;
  day: number;
  start: number;
  duration: number;
  kind: EventKind;
  priority: Priority;
  allowMove?: boolean;
}

export interface PlanOption {
  id: string;
  title: string;
  vibe: string;
  summary: string;
  placements: Placement[];
  removeIds?: string[];
  added?: NewEventInput[];
  warnings: string[];
}

export interface PlanResponse {
  plans: PlanOption[];
  source: "ai" | "local";
  model?: string;
  message?: string;
}

export const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];

export const CATEGORY_META: Record<
  Category,
  {
    label: string;
    emoji: string;
    block: string;
    line: string;
    bar: string;
    chip: string;
    dot: string;
  }
> = {
  kerja: {
    label: "Kerja",
    emoji: "💼",
    block: "bg-kerja-soft",
    line: "border-kerja-line",
    bar: "bg-kerja-bar",
    chip: "bg-kerja-soft text-kerja-bar",
    dot: "bg-kerja-bar",
  },
  kuliah: {
    label: "Kuliah",
    emoji: "🎓",
    block: "bg-kuliah-soft",
    line: "border-kuliah-line",
    bar: "bg-kuliah-bar",
    chip: "bg-kuliah-soft text-kuliah-bar",
    dot: "bg-kuliah-bar",
  },
  olahraga: {
    label: "Olahraga",
    emoji: "🏃",
    block: "bg-olahraga-soft",
    line: "border-olahraga-line",
    bar: "bg-olahraga-bar",
    chip: "bg-olahraga-soft text-olahraga-bar",
    dot: "bg-olahraga-bar",
  },
  istirahat: {
    label: "Istirahat",
    emoji: "😴",
    block: "bg-istirahat-soft",
    line: "border-istirahat-line",
    bar: "bg-istirahat-bar",
    chip: "bg-istirahat-soft text-istirahat-bar",
    dot: "bg-istirahat-bar",
  },
  sosial: {
    label: "Sosial",
    emoji: "🫂",
    block: "bg-sosial-soft",
    line: "border-sosial-line",
    bar: "bg-sosial-bar",
    chip: "bg-sosial-soft text-sosial-bar",
    dot: "bg-sosial-bar",
  },
  lainnya: {
    label: "Lainnya",
    emoji: "✨",
    block: "bg-lainnya-soft",
    line: "border-lainnya-line",
    bar: "bg-lainnya-bar",
    chip: "bg-lainnya-soft text-lainnya-bar",
    dot: "bg-lainnya-bar",
  },
};

export const PRIORITY_META: Record<Priority, { label: string; stars: string }> = {
  1: { label: "Santai", stars: "★" },
  2: { label: "Penting", stars: "★★" },
  3: { label: "Wajib", stars: "★★★" },
};
