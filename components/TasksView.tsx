"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CATEGORY_META,
  PRIORITY_META,
  type Category,
  type ScheduleEvent,
  type Task,
  type TaskPriority,
} from "@/lib/types";
import { usePlanner } from "@/lib/store";
import { formatDue, parseISODate, todayISO } from "@/lib/tasks";
import { DAYS, DAYS_SHORT, fmtTime, parseTime } from "@/lib/time";
import { segmentsForDay } from "@/lib/segments";
import { useDialogA11y } from "@/lib/useDialogA11y";
import NavIcon from "./NavIcon";

const ESTIMATES = [15, 30, 45, 60, 90, 120, 180];
const CATEGORIES: Category[] = [
  "kerja",
  "kuliah",
  "olahraga",
  "istirahat",
  "sosial",
  "lainnya",
];

function minutesToInput(minutes: number): string {
  const safe = Math.max(0, Math.min(24 * 60, minutes));
  return `${String(Math.floor(safe / 60)).padStart(2, "0")}:${String(
    safe % 60,
  ).padStart(2, "0")}`;
}

function findConflict(
  events: ScheduleEvent[],
  day: number,
  start: number,
  duration: number,
) {
  return segmentsForDay(events, day).find(
    (segment) =>
      start < segment.start + segment.duration &&
      segment.start < start + duration,
  );
}

function findFreeStart(
  events: ScheduleEvent[],
  day: number,
  duration: number,
  from = 7 * 60,
): number | null {
  const segments = segmentsForDay(events, day).sort(
    (a, b) => a.start - b.start,
  );
  for (
    let start = Math.ceil(from / 15) * 15;
    start + duration <= 24 * 60;
    start += 15
  ) {
    const conflict = segments.some(
      (segment) =>
        start < segment.start + segment.duration &&
        segment.start < start + duration,
    );
    if (!conflict) return start;
  }
  return null;
}

function TaskRow({
  task,
  today,
  linkedEvent,
  onToggle,
  onDelete,
  onSchedule,
  onUnschedule,
}: {
  task: Task;
  today: string;
  linkedEvent: ScheduleEvent | undefined;
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
  onSchedule: (task: Task) => void;
  onUnschedule: (id: string) => void;
}) {
  const scheduled = Boolean(linkedEvent);
  const overdue = !task.done && !scheduled && task.dueDate < today;
  const meta = CATEGORY_META[task.category] ?? CATEGORY_META.lainnya;

  return (
    <li className="flex flex-wrap items-center gap-2 px-4 py-3 sm:flex-nowrap">
      <button
        type="button"
        onClick={() => onToggle(task.id)}
        aria-label={
          task.done
            ? `Tandai belum selesai: ${task.title}`
            : `Tandai selesai: ${task.title}`
        }
        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 text-[10px] transition-colors ${
          task.done
            ? "border-pine bg-pine text-white"
            : "border-line-strong text-transparent hover:border-pine"
        }`}
      >
        ✓
      </button>

      <div className="min-w-0 flex-1">
        <p
          className={`truncate text-[13px] font-bold ${
            task.done ? "text-muted line-through" : "text-ink"
          }`}
        >
          {task.title}
        </p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[10.5px] font-semibold text-muted">
          <span className={overdue ? "font-bold text-danger" : ""}>
            {formatDue(task.dueDate, today)}
          </span>
          <span aria-hidden className="h-1 w-1 rounded-full bg-line-strong" />
          <span className="inline-flex items-center gap-1">
            <span
              aria-hidden
              className={`h-1.5 w-1.5 rounded-full ${meta.dot}`}
            />
            {meta.label}
          </span>
          <span aria-hidden className="h-1 w-1 rounded-full bg-line-strong" />
          <span>{PRIORITY_META[task.priority].label}</span>
          <span aria-hidden className="h-1 w-1 rounded-full bg-line-strong" />
          <span className="tabular">{task.estimateMinutes} mnt</span>
        </p>
        {linkedEvent && (
          <p className="mt-1 inline-flex items-center gap-1 rounded-full bg-primary-soft px-2 py-0.5 text-[10px] font-semibold text-primary">
            <NavIcon name="calendar" className="h-3 w-3" />
            Terjadwal {DAYS[linkedEvent.day]}{" "}
            <span className="tabular">
              {fmtTime(linkedEvent.start)}–
              {fmtTime(linkedEvent.start + linkedEvent.duration)}
            </span>
          </p>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-1">
        {!task.done && !scheduled && (
          <button
            type="button"
            onClick={() => onSchedule(task)}
            className="btn btn-secondary h-7 px-2 text-[10.5px]"
          >
            <NavIcon name="calendar" className="h-3.5 w-3.5" />
            Jadwalkan
          </button>
        )}
        {!task.done && scheduled && (
          <button
            type="button"
            onClick={() => onUnschedule(task.id)}
            className="btn btn-ghost h-7 px-2 text-[10.5px] text-muted"
          >
            Batal
          </button>
        )}
        <button
          type="button"
          onClick={() => onDelete(task.id)}
          aria-label={`Hapus task ${task.title}`}
          className="btn btn-ghost h-7 w-7 p-0 text-xs"
        >
          ✕
        </button>
      </div>
    </li>
  );
}

function TaskSection({
  title,
  tone,
  tasks,
  today,
  eventsById,
  onToggle,
  onDelete,
  onSchedule,
  onUnschedule,
}: {
  title: string;
  tone: string;
  tasks: Task[];
  today: string;
  eventsById: Map<string, ScheduleEvent>;
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
  onSchedule: (task: Task) => void;
  onUnschedule: (id: string) => void;
}) {
  if (tasks.length === 0) return null;
  return (
    <section className="card overflow-hidden">
      <header className="flex items-center gap-2 border-b border-line px-4 py-2.5">
        <span aria-hidden className={`h-2 w-2 rounded-full ${tone}`} />
        <h3 className="text-[12px] font-extrabold">{title}</h3>
        <span className="rounded-full bg-paper px-1.5 text-[10px] font-bold tabular text-muted">
          {tasks.length}
        </span>
      </header>
      <ul className="divide-y divide-line">
        {tasks.map((task) => (
          <TaskRow
            key={task.id}
            task={task}
            today={today}
            linkedEvent={
              task.scheduledEventId
                ? eventsById.get(task.scheduledEventId)
                : undefined
            }
            onToggle={onToggle}
            onDelete={onDelete}
            onSchedule={onSchedule}
            onUnschedule={onUnschedule}
          />
        ))}
      </ul>
    </section>
  );
}

function ScheduleTaskDialog({
  task,
  events,
  onClose,
  onSchedule,
}: {
  task: Task;
  events: ScheduleEvent[];
  onClose: () => void;
  onSchedule: (day: number, start: number) => void;
}) {
  const dialogRef = useDialogA11y<HTMLDivElement>(onClose);
  const dueDay = (parseISODate(task.dueDate).getDay() + 6) % 7;
  const [day, setDay] = useState(dueDay);
  const [startInput, setStartInput] = useState(() =>
    minutesToInput(
      findFreeStart(events, dueDay, task.estimateMinutes, 7 * 60) ?? 9 * 60,
    ),
  );
  const [error, setError] = useState<string | null>(null);

  const start = parseTime(startInput);
  const end = start === null ? null : start + task.estimateMinutes;
  const conflict =
    start === null
      ? undefined
      : findConflict(events, day, start, task.estimateMinutes);
  const overflow = end !== null && end > 24 * 60;

  function handleFindSlot() {
    const slot = findFreeStart(events, day, task.estimateMinutes, 7 * 60);
    if (slot === null) {
      setError("Tidak ada slot kosong yang cukup di hari itu.");
      return;
    }
    setStartInput(minutesToInput(slot));
    setError(null);
  }

  function handleSubmit(submitEvent: React.FormEvent) {
    submitEvent.preventDefault();
    if (start === null) {
      setError("Jam mulai belum valid.");
      return;
    }
    if (overflow) {
      setError("Task selesai melewati pukul 24.00. Pilih jam lebih awal.");
      return;
    }
    if (conflict) {
      setError(
        `Bentrok dengan ${conflict.event.title} (${fmtTime(
          conflict.start,
        )}–${fmtTime(conflict.start + conflict.duration)}).`,
      );
      return;
    }
    onSchedule(day, start);
  }

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-ink/40 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="task-schedule-title"
        onClick={(clickEvent) => clickEvent.stopPropagation()}
        className="w-full max-w-md rounded-t-2xl border border-line bg-surface p-4 shadow-2xl sm:rounded-2xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2
              id="task-schedule-title"
              className="font-display text-lg font-extrabold leading-tight"
            >
              Jadwalkan task
            </h2>
            <p className="mt-0.5 truncate text-xs font-semibold text-muted">
              {task.title}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn btn-ghost h-9 w-9 shrink-0 p-0 text-base"
            aria-label="Tutup"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <div>
            <p className="label">Hari</p>
            <div className="grid grid-cols-7 gap-1">
              {DAYS.map((dayName, index) => (
                <button
                  key={dayName}
                  type="button"
                  onClick={() => {
                    setDay(index);
                    setError(null);
                  }}
                  aria-pressed={day === index}
                  aria-label={`Pilih hari ${dayName}`}
                  className={`h-9 rounded-lg border text-[10.5px] font-semibold transition-colors ${
                    day === index
                      ? "border-primary bg-primary-soft text-primary"
                      : "border-line bg-surface text-ink-soft hover:border-line-strong"
                  }`}
                >
                  {DAYS_SHORT[index]}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-end gap-2">
            <div>
              <label className="label" htmlFor="task-schedule-start">
                Mulai
              </label>
              <input
                id="task-schedule-start"
                data-autofocus
                type="time"
                value={startInput}
                onChange={(inputEvent) => {
                  setStartInput(inputEvent.target.value);
                  setError(null);
                }}
                className="field h-10 w-32 tabular"
              />
            </div>
            <div className="pb-2 text-[11.5px] font-semibold text-muted">
              <p>
                Durasi{" "}
                <strong className="text-ink-soft">
                  {task.estimateMinutes} mnt
                </strong>
              </p>
              <p className="tabular">
                Selesai {end !== null && end <= 24 * 60 ? fmtTime(end) : "—"}
              </p>
            </div>
            <button
              type="button"
              onClick={handleFindSlot}
              className="btn btn-secondary h-10 text-xs"
            >
              Cari slot
            </button>
          </div>

          {(error || conflict || overflow) && (
            <p
              role="alert"
              className="rounded-lg border border-danger-line bg-danger-soft px-3 py-2 text-[11.5px] font-semibold text-danger"
            >
              {error ||
                (overflow
                  ? "Task selesai melewati pukul 24.00. Pilih jam lebih awal."
                  : `Bentrok dengan ${conflict?.event.title} (${fmtTime(
                      conflict?.start ?? 0,
                    )}–${fmtTime(
                      (conflict?.start ?? 0) + (conflict?.duration ?? 0),
                    )}).`)}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="btn btn-secondary"
            >
              Batal
            </button>
            <button type="submit" className="btn btn-primary">
              Jadwalkan
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function TasksView() {
  const {
    tasks,
    events,
    hydrated,
    addTask,
    toggleTask,
    deleteTask,
    scheduleTask,
    unscheduleTask,
  } = usePlanner();
  const [today, setToday] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [category, setCategory] = useState<Category>("lainnya");
  const [priority, setPriority] = useState<TaskPriority>(2);
  const [estimateMinutes, setEstimateMinutes] = useState(60);
  const [scheduling, setScheduling] = useState<Task | null>(null);

  useEffect(() => {
    const value = todayISO();
    setToday(value);
    setDueDate((current) => current || value);
  }, []);

  const eventsById = useMemo(
    () => new Map(events.map((event) => [event.id, event])),
    [events],
  );

  const groups = useMemo(() => {
    const todayValue = today ?? todayISO();
    const open = tasks.filter((task) => !task.done);
    const unscheduled = open.filter(
      (task) =>
        !task.scheduledEventId || !eventsById.has(task.scheduledEventId),
    );
    const scheduled = open
      .filter(
        (task) =>
          task.scheduledEventId && eventsById.has(task.scheduledEventId),
      )
      .sort((a, b) => {
        const eventA = eventsById.get(a.scheduledEventId ?? "");
        const eventB = eventsById.get(b.scheduledEventId ?? "");
        return (
          (eventA?.day ?? 0) - (eventB?.day ?? 0) ||
          (eventA?.start ?? 0) - (eventB?.start ?? 0)
        );
      });

    return {
      overdue: unscheduled
        .filter((task) => task.dueDate < todayValue)
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
      dueToday: unscheduled.filter((task) => task.dueDate === todayValue),
      upcoming: unscheduled
        .filter((task) => task.dueDate > todayValue)
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
      scheduled,
      done: tasks
        .filter((task) => task.done)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    };
  }, [tasks, today, eventsById]);

  const openCount =
    groups.overdue.length +
    groups.dueToday.length +
    groups.upcoming.length +
    groups.scheduled.length;

  function handleSubmit(submitEvent: React.FormEvent) {
    submitEvent.preventDefault();
    const value = title.trim();
    if (!value) return;
    addTask({
      title: value,
      dueDate: dueDate || today || todayISO(),
      category,
      priority,
      estimateMinutes,
      notes: "",
    });
    setTitle("");
  }

  if (!hydrated || !today) {
    return (
      <div className="mx-auto max-w-[900px]">
        <div className="card px-4 py-10 text-center text-sm font-semibold text-muted">
          Memuat tasks…
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[900px]">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-muted">
            Tasks
          </p>
          <h2 className="font-display text-xl font-extrabold leading-tight sm:text-2xl">
            To-do
          </h2>
          <p className="mt-1 max-w-xl text-xs font-semibold leading-relaxed text-muted">
            Task adalah hal yang belum punya slot waktu. Saat siap, jadwalkan ke
            kalender supaya muncul sebagai blok kegiatan.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <span className="chip">{openCount} terbuka</span>
          <span className="chip">{groups.scheduled.length} terjadwal</span>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="card mb-4 p-3 sm:p-4">
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="min-w-0 flex-1">
            <label htmlFor="task-title" className="sr-only">
              Nama task
            </label>
            <input
              id="task-title"
              value={title}
              onChange={(inputEvent) => setTitle(inputEvent.target.value)}
              placeholder="Tambah task, cth. Kirim laporan"
              className="field h-10"
            />
          </div>
          <button
            type="submit"
            disabled={!title.trim()}
            className="btn btn-primary h-10 disabled:cursor-not-allowed disabled:opacity-50"
          >
            + Tambah task
          </button>
        </div>

        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div>
            <label htmlFor="task-due" className="sr-only">
              Jatuh tempo
            </label>
            <input
              id="task-due"
              type="date"
              value={dueDate}
              onChange={(inputEvent) => setDueDate(inputEvent.target.value)}
              className="field h-10 tabular"
            />
          </div>
          <div>
            <label htmlFor="task-category" className="sr-only">
              Kategori
            </label>
            <select
              id="task-category"
              value={category}
              onChange={(inputEvent) =>
                setCategory(inputEvent.target.value as Category)
              }
              className="field h-10"
            >
              {CATEGORIES.map((value) => (
                <option key={value} value={value}>
                  {CATEGORY_META[value].label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="task-priority" className="sr-only">
              Prioritas
            </label>
            <select
              id="task-priority"
              value={priority}
              onChange={(inputEvent) =>
                setPriority(Number(inputEvent.target.value) as TaskPriority)
              }
              className="field h-10"
            >
              {([1, 2, 3] as TaskPriority[]).map((value) => (
                <option key={value} value={value}>
                  {PRIORITY_META[value].label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="task-estimate" className="sr-only">
              Estimasi
            </label>
            <select
              id="task-estimate"
              value={estimateMinutes}
              onChange={(inputEvent) =>
                setEstimateMinutes(Number(inputEvent.target.value))
              }
              className="field h-10"
            >
              {ESTIMATES.map((value) => (
                <option key={value} value={value}>
                  {value} menit
                </option>
              ))}
            </select>
          </div>
        </div>
      </form>

      {tasks.length === 0 ? (
        <div className="card px-4 py-12 text-center">
          <span aria-hidden className="text-xl">
            ✓
          </span>
          <p className="mt-1 font-display text-sm font-extrabold">
            Belum ada task
          </p>
          <p className="mt-0.5 text-xs font-semibold text-muted">
            Tambah tugas pertama di form atas, lalu jadwalkan saat sudah siap.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <TaskSection
            title="Terlambat"
            tone="bg-danger"
            tasks={groups.overdue}
            today={today}
            eventsById={eventsById}
            onToggle={toggleTask}
            onDelete={deleteTask}
            onSchedule={setScheduling}
            onUnschedule={unscheduleTask}
          />
          <TaskSection
            title="Hari ini"
            tone="bg-pine"
            tasks={groups.dueToday}
            today={today}
            eventsById={eventsById}
            onToggle={toggleTask}
            onDelete={deleteTask}
            onSchedule={setScheduling}
            onUnschedule={unscheduleTask}
          />
          <TaskSection
            title="Akan datang"
            tone="bg-kerja-bar"
            tasks={groups.upcoming}
            today={today}
            eventsById={eventsById}
            onToggle={toggleTask}
            onDelete={deleteTask}
            onSchedule={setScheduling}
            onUnschedule={unscheduleTask}
          />
          <TaskSection
            title="Terjadwal"
            tone="bg-primary"
            tasks={groups.scheduled}
            today={today}
            eventsById={eventsById}
            onToggle={toggleTask}
            onDelete={deleteTask}
            onSchedule={setScheduling}
            onUnschedule={unscheduleTask}
          />
          <TaskSection
            title="Selesai"
            tone="bg-line-strong"
            tasks={groups.done}
            today={today}
            eventsById={eventsById}
            onToggle={toggleTask}
            onDelete={deleteTask}
            onSchedule={setScheduling}
            onUnschedule={unscheduleTask}
          />
        </div>
      )}

      {scheduling && (
        <ScheduleTaskDialog
          task={scheduling}
          events={events}
          onClose={() => setScheduling(null)}
          onSchedule={(day, start) => {
            scheduleTask(scheduling.id, day, start);
            setScheduling(null);
          }}
        />
      )}
    </div>
  );
}
