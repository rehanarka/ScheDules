"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type MouseEvent,
} from "react";
import {
  DAYS,
  DAYS_SHORT,
  clampTime,
  fmtRange,
  fmtTime,
  formatDayDate,
  formatWeekRange,
  snap,
  weekDates,
} from "@/lib/time";
import { CATEGORY_META, type ScheduleEvent } from "@/lib/types";
import { segmentsForDay, type EventSegment } from "@/lib/segments";

const HOUR_HEIGHT = 56;
const PX_PER_MIN = HOUR_HEIGHT / 60;
const HOURS = Array.from({ length: 24 }, (_, index) => index);

interface LaidOutEvent {
  item: EventSegment;
  lane: number;
  lanes: number;
}

function layoutDay(items: EventSegment[]): LaidOutEvent[] {
  const sorted = [...items].sort(
    (a, b) => a.start - b.start || b.duration - a.duration,
  );
  const result: LaidOutEvent[] = [];
  let cluster: { item: EventSegment; lane: number }[] = [];
  let laneEnds: number[] = [];
  let clusterEnd = 0;

  const flush = () => {
    const lanes = Math.max(laneEnds.length, 1);
    for (const item of cluster) result.push({ ...item, lanes });
    cluster = [];
    laneEnds = [];
  };

  for (const item of sorted) {
    const end = item.start + item.duration;
    if (cluster.length > 0 && item.start >= clusterEnd) {
      flush();
      clusterEnd = 0;
    }

    let lane = laneEnds.findIndex((laneEnd) => laneEnd <= item.start);
    if (lane === -1) {
      lane = laneEnds.length;
      laneEnds.push(end);
    } else {
      laneEnds[lane] = end;
    }

    cluster.push({ item, lane });
    clusterEnd = Math.max(clusterEnd, end);
  }
  if (cluster.length > 0) flush();
  return result;
}

interface WeekGridProps {
  events: ScheduleEvent[];
  conflictSegments: Set<string>;
  selectedDay: number;
  ready: boolean;
  onSelectDay: (day: number) => void;
  onCreateAt: (day: number, start: number) => void;
  onEdit: (event: ScheduleEvent) => void;
  onMove: (id: string, day: number, start: number) => void;
}

export default function WeekGrid({
  events,
  conflictSegments,
  selectedDay,
  ready,
  onSelectDay,
  onCreateAt,
  onEdit,
  onMove,
}: WeekGridProps) {
  const [now, setNow] = useState<number | null>(null);
  const [dates, setDates] = useState<Date[] | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const didScroll = useRef(false);

  useEffect(() => {
    setDates(weekDates());
  }, []);

  useEffect(() => {
    const update = () => {
      const date = new Date();
      setNow(date.getHours() * 60 + date.getMinutes());
    };
    update();
    const timer = window.setInterval(update, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const todayIndex = dates ? (new Date().getDay() + 6) % 7 : -1;

  useEffect(() => {
    if (!ready || didScroll.current) return;
    const node = scrollRef.current;
    if (!node) return;
    didScroll.current = true;
    const dayIndex = (new Date().getDay() + 6) % 7;
    const starts = segmentsForDay(events, dayIndex).map(
      (segment) => segment.start,
    );
    const earliest = starts.length > 0 ? Math.min(...starts) : 6 * 60;
    node.scrollTop = Math.max(0, ((earliest - 45) / 60) * HOUR_HEIGHT);
  }, [ready, events]);

  const byDay = useMemo(
    () =>
      DAYS.map((_, day) =>
        layoutDay(segmentsForDay(events, day)),
      ),
    [events],
  );

  function jumpToToday() {
    onSelectDay(todayIndex >= 0 ? todayIndex : 0);
    const node = scrollRef.current;
    if (!node) return;
    const target = now === null ? 6 * 60 : Math.max(0, now - 120);
    node.scrollTo({ top: (target / 60) * HOUR_HEIGHT, behavior: "smooth" });
  }

  function handleColumnClick(event: MouseEvent<HTMLDivElement>, day: number) {
    if ((event.target as HTMLElement).closest("[data-event-block]")) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const minutes = snap((event.clientY - rect.top) / PX_PER_MIN, 30);
    onCreateAt(day, clampTime(minutes, 60));
  }

  function handleDragStart(event: DragEvent<HTMLButtonElement>, item: ScheduleEvent) {
    event.dataTransfer.setData("text/plain", item.id);
    event.dataTransfer.effectAllowed = "move";
  }

  function handleDrop(event: DragEvent<HTMLDivElement>, day: number) {
    event.preventDefault();
    const id = event.dataTransfer.getData("text/plain");
    const dragged = events.find((item) => item.id === id);
    if (!dragged) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const minutes = snap((event.clientY - rect.top) / PX_PER_MIN, 15);
    onMove(id, day, clampTime(minutes, dragged.duration));
  }

  return (
    <section aria-label="Jadwal mingguan" className="card min-w-0 overflow-hidden">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line px-3 py-2.5 sm:px-4">
        <div className="flex min-w-0 items-center gap-2">
          <h2 className="text-[13px] font-extrabold tracking-tight">
            Jadwal mingguan
          </h2>
          <span className="truncate text-xs font-semibold text-muted tabular">
            {dates ? formatWeekRange(dates) : ""}
          </span>
        </div>

        <div className="ms-auto flex items-center gap-3">
          <span className="hidden items-center gap-1.5 text-[11px] font-semibold text-muted md:flex">
            <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-pine" />
            Sekarang
          </span>
          <span className="hidden items-center gap-1.5 text-[11px] font-semibold text-muted md:flex">
            <span aria-hidden className="text-[10px]">📌</span> Tetap
          </span>
          <span className="hidden items-center gap-1.5 text-[11px] font-semibold text-muted md:flex">
            <span aria-hidden className="text-[10px]">🔒</span> Terkunci
          </span>
          <span className="hidden items-center gap-1.5 text-[11px] font-semibold text-muted sm:flex">
            <span aria-hidden className="text-[10px]">⠿</span> Fleksibel
          </span>
          <button type="button" onClick={jumpToToday} className="btn btn-secondary h-8 px-2.5 text-[11px]">
            Hari ini
          </button>
        </div>
      </div>

      <div ref={scrollRef} className="scroll-thin max-h-[68vh] overflow-y-auto overscroll-contain">
        <div className="flex min-w-0">
          <div className="w-11 shrink-0 sm:w-12">
            <div className="sticky top-0 z-20 h-14 border-b border-line bg-surface" />
            {HOURS.map((hour) => (
              <div key={hour} className="relative h-14">
                <span className="absolute -top-2 end-2 rounded bg-surface px-1 text-[11.5px] font-medium tabular text-muted">
                  {fmtTime(hour * 60)}
                </span>
              </div>
            ))}
          </div>

          <div className="flex min-w-0 flex-1">
            {DAYS.map((day, dayIndex) => {
              const isToday = todayIndex === dayIndex;
              const isSelected = selectedDay === dayIndex;
              return (
                <div
                  key={day}
                  className={`min-w-0 flex-1 border-s border-line/70 ${
                    isSelected ? "block" : "hidden lg:block"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectDay(dayIndex)}
                    aria-pressed={isSelected}
                    aria-label={`Pilih hari ${day}`}
                    className={`sticky top-0 z-20 flex h-14 w-full flex-col items-center justify-center gap-0.5 border-b border-line transition-colors ${
                      isToday ? "bg-primary-soft" : isSelected ? "bg-sidebar" : "bg-surface"
                    }`}
                  >
                    <span
                      className={`text-[12.5px] font-semibold ${
                        isToday ? "text-primary" : "text-ink-soft"
                      }`}
                    >
                      <span className="lg:hidden">{DAYS_SHORT[dayIndex]}</span>
                      <span className="hidden lg:inline">{DAYS[dayIndex]}</span>
                    </span>
                    <span className="flex items-center gap-1 text-[10.5px] font-medium tabular text-muted">
                      {dates ? formatDayDate(dates[dayIndex]) : "—"}
                      <span aria-hidden className="h-1 w-1 rounded-full bg-line-strong" />
                      {byDay[dayIndex].length}
                    </span>
                  </button>

                  <div
                    data-day={dayIndex}
                    className={`relative ${dayIndex >= 5 ? "bg-paper/50" : "bg-surface"}`}
                    style={{ height: HOUR_HEIGHT * 24 }}
                    onClick={(event) => handleColumnClick(event, dayIndex)}
                    onDragOver={(event) => event.preventDefault()}
                    onDrop={(event) => handleDrop(event, dayIndex)}
                  >
                    {HOURS.map((hour) => (
                      <div
                        key={hour}
                        className="h-14 border-t border-line/70 first:border-t-0"
                      />
                    ))}

                    {now !== null && isToday && (
                      <div
                        className="pointer-events-none absolute inset-x-0 z-10 flex items-center"
                        style={{ top: now * PX_PER_MIN }}
                        title="Waktu sekarang"
                      >
                        <span className="h-2 w-2 rounded-full bg-pine" />
                        <span className="h-[1.5px] flex-1 bg-pine/80" />
                        <span className="rounded-full bg-pine px-1 text-[9px] font-bold tabular text-white">
                          {fmtTime(now)}
                        </span>
                      </div>
                    )}

                    {byDay[dayIndex].map(({ item, lane, lanes }) => {
                      const event = item.event;
                      const isContinuation = item.part === "end";
                      const height = Math.max(item.duration * PX_PER_MIN, 24);
                      const meta = CATEGORY_META[event.category];
                      const isConflict = conflictSegments.has(
                        `${event.id}-${item.day}-${item.start}`,
                      );
                      const isFlexible = event.kind === "flexible";

                      return (
                        <button
                          key={`${event.id}-${item.part}`}
                          type="button"
                          data-event-block
                          draggable={isFlexible && !isContinuation}
                          onDragStart={(dragEvent) => handleDragStart(dragEvent, event)}
                          onClick={(clickEvent) => {
                            clickEvent.stopPropagation();
                            onEdit(event);
                          }}
                          title={`${event.title} · ${fmtRange(item.start, item.duration)} · ${
                            isContinuation
                              ? "lanjutan dari hari sebelumnya"
                              : event.kind === "fixed"
                                ? event.allowMove === false
                                  ? "jadwal tetap terkunci"
                                  : "jadwal tetap, bisa digeser saat bentrok"
                                : "bisa digeser"
                          }`}
                          aria-label={`${event.title}, ${DAYS[dayIndex]} ${fmtRange(
                            item.start,
                            item.duration,
                          )}, ${
                            isContinuation
                              ? "lanjutan dari hari sebelumnya"
                              : event.kind === "fixed"
                                ? event.allowMove === false
                                  ? "jadwal tetap terkunci"
                                  : "jadwal tetap, bisa digeser saat bentrok"
                                : "jadwal fleksibel"
                          }`}
                          style={{
                            top: item.start * PX_PER_MIN,
                            height,
                            left: `calc(${(lane / lanes) * 100}% + 2px)`,
                            width: `calc(${(100 / lanes)}% - 4px)`,
                          }}
                          className={`group absolute z-[5] flex flex-col items-stretch justify-start overflow-hidden rounded-[10px] border-s-4 ps-2 pe-1.5 pt-1 text-left transition-shadow duration-150 hover:z-[8] hover:shadow-md focus-visible:z-[9] ${meta.block} ${meta.line} ${
                            isFlexible && !isContinuation
                              ? "cursor-grab active:cursor-grabbing"
                              : "cursor-pointer"
                          } ${isConflict ? "ring-2 ring-danger/70 ring-inset" : ""}`}
                        >
                          <span className="flex items-start gap-1.5">
                            <span aria-hidden className="mt-px text-[12px] leading-4">
                              {event.emoji}
                            </span>
                            <span className="min-w-0 flex-1 pe-3">
                              <span className="flex items-center gap-1 text-[12.5px] font-semibold leading-4 text-ink">
                                {isContinuation && (
                                  <span aria-hidden className="shrink-0 text-[9px]">
                                    ↪
                                  </span>
                                )}
                                <span className="truncate">{event.title}</span>
                              </span>
                              {height >= 38 && (
                                <span className="mt-0.5 block truncate text-[11px] font-normal tabular text-ink-soft">
                                  {fmtRange(item.start, item.duration)}
                                </span>
                              )}
                              {height >= 56 && item.part !== "full" && (
                                <span className="mt-0.5 block truncate text-[9.5px] font-medium text-ink-soft/75">
                                  {isContinuation
                                    ? `dari ${DAYS[(dayIndex + 6) % 7]}`
                                    : `lanjut ${DAYS[(dayIndex + 1) % 7]}`}
                                </span>
                              )}
                            </span>
                          </span>

                          {isConflict ? (
                            <span
                              aria-hidden
                              className="absolute end-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-danger text-[9px] font-bold text-white"
                            >
                              !
                            </span>
                          ) : event.kind === "fixed" ? (
                            <span
                              aria-hidden
                              className="absolute end-1 top-1 text-[9px] leading-none opacity-50"
                            >
                              {event.allowMove === false ? "🔒" : "📌"}
                            </span>
                          ) : (
                            <span
                              aria-hidden
                              className="absolute end-1 top-1 hidden text-[10px] leading-none text-ink-soft/50 group-hover:block group-focus-visible:block"
                            >
                              ⠿
                            </span>
                          )}

                          {isConflict && height >= 56 && (
                            <span className="absolute bottom-1 end-1 rounded bg-danger px-1 py-px text-[9px] font-bold text-white">
                              Bentrok
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
