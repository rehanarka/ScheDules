import type { ScheduleEvent } from "./types";

export const MINUTES_PER_DAY = 24 * 60;

export interface EventSegment {
  event: ScheduleEvent;
  day: number;
  start: number;
  duration: number;
  part: "full" | "start" | "end";
}

export function eventSegments(event: ScheduleEvent): EventSegment[] {
  const end = event.start + event.duration;

  if (end <= MINUTES_PER_DAY) {
    return [
      {
        event,
        day: event.day,
        start: event.start,
        duration: event.duration,
        part: "full",
      },
    ];
  }

  const firstDuration = MINUTES_PER_DAY - event.start;
  const secondDuration = end - MINUTES_PER_DAY;

  return [
    {
      event,
      day: event.day,
      start: event.start,
      duration: firstDuration,
      part: "start",
    },
    {
      event,
      day: (event.day + 1) % 7,
      start: 0,
      duration: secondDuration,
      part: "end",
    },
  ];
}

export function segmentsForDay(
  events: ScheduleEvent[],
  day: number,
): EventSegment[] {
  return events
    .flatMap(eventSegments)
    .filter((segment) => segment.day === day);
}

export function isOvernight(event: ScheduleEvent): boolean {
  return event.start + event.duration > MINUTES_PER_DAY;
}
