import {
  ALL_DAYS,
  type Category,
  type EventKind,
  type Placement,
  type PlanOption,
  type Priority,
  type ScheduleEvent,
  type ScheduleWindow,
} from "./types";
import { MINUTES_PER_DAY } from "./time";
import { eventSegments } from "./segments";

export type PlanStyle = "pagi" | "seimbang" | "santai";

export interface Interval {
  start: number;
  end: number;
}

interface OwnedInterval extends Interval {
  id: string;
}

interface StyleConfig {
  key: PlanStyle;
  title: string;
  vibe: string;
  target: number;
  sameDay: number;
  touch: number;
  orphan: number;
}

const PLAN_STYLES: Record<PlanStyle, StyleConfig> = {
  pagi: {
    key: "pagi",
    title: "Pagi Fokus",
    vibe: "Selesaikan lebih awal, sisa hari lega",
    target: 8 * 60,
    sameDay: 1.5,
    touch: 0.3,
    orphan: 0.9,
  },
  seimbang: {
    key: "seimbang",
    title: "Seimbang",
    vibe: "Sebaran rata, tanpa tumpukan",
    target: 13 * 60,
    sameDay: 1.0,
    touch: 0.1,
    orphan: 0.8,
  },
  santai: {
    key: "santai",
    title: "Sore Santai",
    vibe: "Renggang, ada jeda antar kegiatan",
    target: 17 * 60,
    sameDay: 0.6,
    touch: -0.35,
    orphan: 0.4,
  },
};

export const STYLE_ORDER: PlanStyle[] = ["pagi", "seimbang", "santai"];

const DEFAULT_WINDOW: ScheduleWindow = {
  days: ALL_DAYS,
  from: 6 * 60,
  to: 23 * 60,
};

export function eventEnd(event: ScheduleEvent): number {
  return event.start + event.duration;
}

export function isOverlapping(a: Interval, b: Interval): boolean {
  return a.start < b.end && b.start < a.end;
}

export function effectiveWindow(event: ScheduleEvent): ScheduleWindow {
  return event.window ?? DEFAULT_WINDOW;
}

export function buildOccupancy(
  events: ScheduleEvent[],
  skipId?: string,
): Map<number, Interval[]> {
  const occupancy = new Map<number, Interval[]>();
  for (let day = 0; day < 7; day++) occupancy.set(day, []);
  for (const event of events) {
    if (event.kind !== "fixed") continue;
    if (event.id === skipId) continue;
    for (const segment of eventSegments(event)) {
      occupancy
        .get(segment.day)
        ?.push({ start: segment.start, end: segment.start + segment.duration });
    }
  }
  return occupancy;
}

function freeBlock(occupied: Interval[], start: number, end: number): Interval {
  let blockStart = 0;
  let blockEnd = MINUTES_PER_DAY;
  for (const interval of occupied) {
    if (interval.end <= start) blockStart = Math.max(blockStart, interval.end);
    else if (interval.start >= end) blockEnd = Math.min(blockEnd, interval.start);
  }
  return { start: blockStart, end: blockEnd };
}

function isValidSlot(
  day: number,
  start: number,
  duration: number,
  occupied: Interval[],
  window: ScheduleWindow,
): boolean {
  const end = start + duration;
  if (start < 0 || end > MINUTES_PER_DAY) return false;
  if (!window.days.includes(day)) return false;
  if (start < window.from || end > window.to) return false;
  const slot = { start, end };
  return !occupied.some((interval) => isOverlapping(slot, interval));
}

function scoreSlot(
  day: number,
  start: number,
  event: ScheduleEvent,
  occupied: Interval[],
  config: StyleConfig,
): number {
  const end = start + event.duration;
  let score = 0;

  if (day === event.day) score += config.sameDay;

  const midpoint = start + event.duration / 2;
  score -= Math.abs(midpoint - config.target) / MINUTES_PER_DAY;

  if (start < 6 * 60) score -= 1.5;
  if (end > 23 * 60) score -= 1;

  if (event.category === "kerja" && day >= 5) score -= 0.9;
  if (event.category === "olahraga" && day >= 5) score += 0.1;

  for (const interval of occupied) {
    if (interval.end === start || interval.start === end) score += config.touch;
  }

  const block = freeBlock(occupied, start, end);
  for (const remainder of [start - block.start, block.end - end]) {
    if (remainder > 0 && remainder < 20) score -= config.orphan;
  }

  const load = occupied.reduce(
    (total, interval) => total + (interval.end - interval.start),
    0,
  );
  if (load + event.duration > 9 * 60) score -= 0.6;

  if (event.priority === 3 && start >= 21 * 60) score -= 0.5;
  if (event.priority === 1 && start < 8 * 60) score -= 0.2;

  return score;
}

export function placeEvent(
  event: ScheduleEvent,
  occupancy: Map<number, Interval[]>,
  style: PlanStyle,
): { day: number; start: number } | null {
  const config = PLAN_STYLES[style];
  const window = effectiveWindow(event);
  let best: { day: number; start: number; score: number } | null = null;

  for (const day of window.days) {
    const occupied = occupancy.get(day) ?? [];
    const firstSlot = Math.ceil(window.from / 15) * 15;
    for (
      let start = firstSlot;
      start + event.duration <= Math.min(window.to, MINUTES_PER_DAY);
      start += 15
    ) {
      if (!isValidSlot(day, start, event.duration, occupied, window)) continue;
      const score = scoreSlot(day, start, event, occupied, config);
      if (!best || score > best.score) best = { day, start, score };
    }
  }

  return best ? { day: best.day, start: best.start } : null;
}

function orderFlexible(events: ScheduleEvent[]): ScheduleEvent[] {
  return events
    .filter((event) => event.kind === "flexible")
    .sort(
      (a, b) =>
        b.priority - a.priority ||
        b.duration - a.duration ||
        a.day - b.day ||
        a.start - b.start,
    );
}

interface Block {
  id: string;
  day: number;
  start: number;
  duration: number;
  kind: EventKind;
  priority: Priority;
  category: Category;
  allowMove: boolean;
  window: ScheduleWindow;
}

function toBlock(event: ScheduleEvent): Block {
  return {
    id: event.id,
    day: event.day,
    start: event.start,
    duration: event.duration,
    kind: event.kind,
    priority: event.priority,
    category: event.category,
    allowMove: event.kind === "flexible" ? true : event.allowMove !== false,
    window:
      event.kind === "flexible"
        ? effectiveWindow(event)
        : { days: ALL_DAYS, from: 6 * 60, to: 23 * 60 },
  };
}

function blockSegments(block: Block): { day: number; start: number; end: number }[] {
  const end = block.start + block.duration;
  if (end <= MINUTES_PER_DAY) {
    return [{ day: block.day, start: block.start, end }];
  }
  return [
    { day: block.day, start: block.start, end: MINUTES_PER_DAY },
    {
      day: (block.day + 1) % 7,
      start: 0,
      end: end - MINUTES_PER_DAY,
    },
  ];
}

function conflictingPairs(blocks: Block[]): [Block, Block][] {
  const segments = blocks.flatMap((block) =>
    blockSegments(block).map((segment) => ({ block, ...segment })),
  );
  const pairs: [Block, Block][] = [];
  const seen = new Set<string>();

  for (let i = 0; i < segments.length; i++) {
    for (let j = i + 1; j < segments.length; j++) {
      const a = segments[i];
      const b = segments[j];
      if (a.block.id === b.block.id) continue;
      if (a.day !== b.day) continue;
      if (!(a.start < b.end && b.start < a.end)) continue;

      const key = [a.block.id, b.block.id].sort().join("|");
      if (seen.has(key)) continue;
      seen.add(key);
      pairs.push([a.block, b.block]);
    }
  }

  return pairs;
}

function relocationCost(block: Block, day: number, start: number): number {
  const distance = Math.abs(start - block.start);
  const dayPenalty =
    day === block.day ? 0 : block.category === "kerja" ? 10 * 60 : 4 * 60;
  const weekendPenalty =
    block.category === "kerja" && day >= 5 && block.day < 5 ? 6 * 60 : 0;
  return distance + dayPenalty + weekendPenalty;
}

function findRelocation(
  block: Block,
  blocks: Block[],
): { day: number; start: number; cost: number } | null {
  const occupancy = new Map<number, Interval[]>();
  for (let day = 0; day < 7; day++) occupancy.set(day, []);
  for (const other of blocks) {
    if (other.id === block.id) continue;
    for (const segment of blockSegments(other)) {
      occupancy
        .get(segment.day)
        ?.push({ start: segment.start, end: segment.end });
    }
  }

  const window = block.window;
  let best: { day: number; start: number; cost: number } | null = null;

  for (const day of window.days) {
    const occupied = occupancy.get(day) ?? [];
    const firstSlot = Math.ceil(window.from / 15) * 15;
    for (
      let start = firstSlot;
      start + block.duration <= Math.min(window.to, MINUTES_PER_DAY);
      start += 15
    ) {
      if (!isValidSlot(day, start, block.duration, occupied, window)) continue;
      const cost = relocationCost(block, day, start);
      if (!best || cost < best.cost) best = { day, start, cost };
    }
  }

  return best;
}

function resolveConflicts(blocks: Block[], warnings: string[]): void {
  const moveCounts = new Map<string, number>();
  const canMove = (id: string) => (moveCounts.get(id) ?? 0) < 2;

  for (let guard = 0; guard < 40; guard++) {
    const pairs = conflictingPairs(blocks);
    if (pairs.length === 0) return;

    let acted = false;

    for (const [a, b] of pairs) {
      const movableFixed = [a, b].filter(
        (block) =>
          block.kind === "fixed" &&
          block.allowMove &&
          block.start + block.duration <= MINUTES_PER_DAY &&
          canMove(block.id),
      );

      const candidates = movableFixed
        .map((block) => ({ block, spot: findRelocation(block, blocks) }))
        .filter(
          (candidate): candidate is { block: Block; spot: { day: number; start: number; cost: number } } =>
            candidate.spot !== null,
        )
        .sort((x, y) => x.spot.cost - y.spot.cost);

      const chosen = candidates[0];
      if (chosen) {
        chosen.block.day = chosen.spot.day;
        chosen.block.start = chosen.spot.start;
        moveCounts.set(
          chosen.block.id,
          (moveCounts.get(chosen.block.id) ?? 0) + 1,
        );
        acted = true;
        break;
      }

      const flexible = [a, b].find(
        (block) => block.kind === "flexible" && canMove(block.id),
      );
      if (flexible) {
        const spot = findRelocation(flexible, blocks);
        if (spot) {
          flexible.day = spot.day;
          flexible.start = spot.start;
          moveCounts.set(flexible.id, (moveCounts.get(flexible.id) ?? 0) + 1);
          acted = true;
          break;
        }
      }
    }

    if (!acted) {
      warnings.push(
        "Ada jadwal tetap yang bentrok dan tidak bisa dipindah. Buka salah satu jadwal untuk ubah jam, atau izinkan digeser saat bentrok.",
      );
      return;
    }
  }

  warnings.push(
    "Bentrok belum sepenuhnya selesai. Coba susun ulang atau ubah jam secara manual.",
  );
}

function collectPlacements(events: ScheduleEvent[], blocks: Block[]): Placement[] {
  const byId = new Map(blocks.map((block) => [block.id, block]));
  const placements: Placement[] = [];

  for (const event of events) {
    const block = byId.get(event.id);
    if (!block) continue;
    const moved = block.day !== event.day || block.start !== event.start;
    if (!moved) continue;

    placements.push({
      id: event.id,
      day: block.day,
      start: block.start,
      note:
        event.kind === "fixed"
          ? "Jadwal tetap digeser karena bentrok"
          : undefined,
    });
  }

  return placements;
}

function movedCounts(events: ScheduleEvent[], placements: Placement[]) {
  let flexibleMoved = 0;
  let fixedMoved = 0;

  for (const placement of placements) {
    const event = events.find((item) => item.id === placement.id);
    if (!event) continue;
    if (event.day === placement.day && event.start === placement.start) continue;
    if (event.kind === "fixed") fixedMoved += 1;
    else flexibleMoved += 1;
  }

  return { flexibleMoved, fixedMoved };
}

export function buildPlan(events: ScheduleEvent[], style: PlanStyle): PlanOption {
  const config = PLAN_STYLES[style];
  const occupancy = buildOccupancy(events);
  const flexible = orderFlexible(events);
  const blocks = events.map(toBlock);
  const byId = new Map(blocks.map((block) => [block.id, block]));
  const warnings: string[] = [];
  let unplacedFlexible = 0;

  for (const event of flexible) {
    const spot = placeEvent(event, occupancy, style);
    if (!spot) {
      unplacedFlexible += 1;
      warnings.push(
        `"${event.title}" belum dapat slot di jendela waktunya.`,
      );
      continue;
    }
    occupancy.get(spot.day)?.push({
      start: spot.start,
      end: spot.start + event.duration,
    });
    const block = byId.get(event.id);
    if (block) {
      block.day = spot.day;
      block.start = spot.start;
    }
  }

  resolveConflicts(blocks, warnings);

  const placements = collectPlacements(events, blocks);
  const { flexibleMoved, fixedMoved } = movedCounts(events, placements);

  const summaryParts: string[] = [];
  if (flexible.length === 0) {
    summaryParts.push("Belum ada jadwal fleksibel untuk disusun.");
  } else {
    if (flexibleMoved > 0) {
      summaryParts.push(
        `${flexibleMoved} dari ${flexible.length} jadwal fleksibel digeser.`,
      );
    }
    if (unplacedFlexible > 0) {
      summaryParts.push(
        `Jadwal penuh: ${unplacedFlexible} jadwal tidak dapat slot.`,
      );
    }
    if (flexibleMoved === 0 && unplacedFlexible === 0) {
      summaryParts.push("Jadwal fleksibel sudah di posisi paling nyaman.");
    }
  }
  if (fixedMoved > 0) {
    summaryParts.push(
      `${fixedMoved} jadwal tetap ikut digeser agar tidak bentrok.`,
    );
  }

  return {
    id: `local-${style}`,
    title: config.title,
    vibe: config.vibe,
    summary: summaryParts.join(" "),
    placements,
    warnings,
  };
}

export function buildPlans(events: ScheduleEvent[]): PlanOption[] {
  return STYLE_ORDER.map((style) => buildPlan(events, style));
}

export function normalizePlacements(
  events: ScheduleEvent[],
  rawPlacements: { id?: unknown; day?: unknown; start?: unknown; note?: unknown }[],
  style: PlanStyle,
): { placements: Placement[]; warnings: string[] } {
  const blocks = events.map(toBlock);
  const byId = new Map(blocks.map((block) => [block.id, block]));
  const conflicts = findConflicts(events);
  const warnings: string[] = [];

  const allowedIds = new Set(
    events
      .filter(
        (event) =>
          event.kind === "flexible" ||
          (event.allowMove !== false && conflicts.has(event.id)),
      )
      .map((event) => event.id),
  );

  const requested = new Map<string, { day: number; start: number; note?: string }>();
  for (const raw of rawPlacements) {
    if (typeof raw.id !== "string") continue;
    if (!allowedIds.has(raw.id) || requested.has(raw.id)) continue;
    if (typeof raw.day !== "number" || typeof raw.start !== "number") continue;
    requested.set(raw.id, {
      day: Math.max(0, Math.min(6, Math.round(raw.day))),
      start: Math.max(0, Math.round(raw.start / 15) * 15),
      note: typeof raw.note === "string" ? raw.note.slice(0, 160) : undefined,
    });
  }

  const occupancy = new Map<number, OwnedInterval[]>();
  for (let day = 0; day < 7; day++) occupancy.set(day, []);
  for (const block of blocks) {
    if (block.kind !== "fixed") continue;
    for (const segment of blockSegments(block)) {
      occupancy.get(segment.day)?.push({
        id: block.id,
        start: segment.start,
        end: segment.end,
      });
    }
  }

  const accepted = new Map<string, Placement>();

  for (const [id, raw] of requested) {
    const block = byId.get(id);
    if (!block) continue;
    const occupied = (occupancy.get(raw.day) ?? []).filter(
      (interval) => interval.id !== id,
    );
    if (!isValidSlot(raw.day, raw.start, block.duration, occupied, block.window)) {
      continue;
    }

    block.day = raw.day;
    block.start = raw.start;

    for (let day = 0; day < 7; day++) {
      const list = occupancy.get(day);
      if (!list) continue;
      const filtered = list.filter((interval) => interval.id !== id);
      if (filtered.length !== list.length) occupancy.set(day, filtered);
    }
    occupancy.get(raw.day)?.push({
      id,
      start: raw.start,
      end: raw.start + block.duration,
    });

    accepted.set(id, { id, day: raw.day, start: raw.start, note: raw.note });
  }

  resolveConflicts(blocks, warnings);

  const placements: Placement[] = [];
  for (const event of events) {
    const block = byId.get(event.id);
    if (!block) continue;
    const moved = block.day !== event.day || block.start !== event.start;
    if (!moved) continue;

    placements.push({
      id: event.id,
      day: block.day,
      start: block.start,
      note:
        accepted.get(event.id)?.note ??
        (event.kind === "fixed"
          ? "Jadwal tetap digeser karena bentrok"
          : undefined),
    });
  }

  return { placements, warnings };
}

export interface ConflictDetail {
  day: number;
  start: number;
  end: number;
  a: ScheduleEvent;
  b: ScheduleEvent;
}

interface SegmentInfo {
  event: ScheduleEvent;
  day: number;
  start: number;
  end: number;
}

function conflictSegmentPairs(events: ScheduleEvent[]): [SegmentInfo, SegmentInfo][] {
  const segments: SegmentInfo[] = events.flatMap((event) =>
    eventSegments(event).map((segment) => ({
      event,
      day: segment.day,
      start: segment.start,
      end: segment.start + segment.duration,
    })),
  );

  const pairs: [SegmentInfo, SegmentInfo][] = [];
  const seen = new Set<string>();

  for (let i = 0; i < segments.length; i++) {
    for (let j = i + 1; j < segments.length; j++) {
      const a = segments[i];
      const b = segments[j];
      if (a.event.id === b.event.id) continue;
      if (a.day !== b.day) continue;
      if (!(a.start < b.end && b.start < a.end)) continue;

      const key = [
        a.event.id,
        b.event.id,
        a.day,
        a.start,
        b.start,
      ]
        .sort()
        .join("|");
      if (seen.has(key)) continue;
      seen.add(key);
      pairs.push([a, b]);
    }
  }

  return pairs;
}

export function findConflictDetails(events: ScheduleEvent[]): ConflictDetail[] {
  return conflictSegmentPairs(events).map(([a, b]) => ({
    day: a.day,
    start: Math.min(a.start, b.start),
    end: Math.max(a.end, b.end),
    a: a.event,
    b: b.event,
  }));
}

export function findConflicts(events: ScheduleEvent[]): Set<string> {
  const conflicted = new Set<string>();
  for (const detail of findConflictDetails(events)) {
    conflicted.add(detail.a.id);
    conflicted.add(detail.b.id);
  }
  return conflicted;
}

export function findConflictSegments(events: ScheduleEvent[]): Set<string> {
  const keys = new Set<string>();
  for (const [a, b] of conflictSegmentPairs(events)) {
    keys.add(`${a.event.id}-${a.day}-${a.start}`);
    keys.add(`${b.event.id}-${b.day}-${b.start}`);
  }
  return keys;
}

export function weekStats(events: ScheduleEvent[]): {
  scheduledMinutes: number;
  flexibleCount: number;
  fixedCount: number;
} {
  const busy: Interval[][] = Array.from({ length: 7 }, () => []);
  for (const event of events) {
    for (const segment of eventSegments(event)) {
      busy[segment.day]?.push({
        start: segment.start,
        end: segment.start + segment.duration,
      });
    }
  }
  let scheduledMinutes = 0;
  for (const intervals of busy) {
    intervals.sort((a, b) => a.start - b.start);
    let cursor = -1;
    for (const interval of intervals) {
      const start = Math.max(interval.start, cursor);
      if (interval.end > start) scheduledMinutes += interval.end - start;
      cursor = Math.max(cursor, interval.end);
    }
  }
  return {
    scheduledMinutes,
    flexibleCount: events.filter((event) => event.kind === "flexible").length,
    fixedCount: events.filter((event) => event.kind === "fixed").length,
  };
}
