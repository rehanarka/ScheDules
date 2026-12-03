import type { ScheduleEvent } from "./types";
import { DAYS, DAYS_SHORT, fmtTime, hoursLabel } from "./time";
import { segmentsForDay, type EventSegment } from "./segments";

export type DayLoad = "kosong" | "longgar" | "seimbang" | "padat";

export interface DayStat {
  day: number;
  minutes: number;
  count: number;
}

interface Interval {
  start: number;
  end: number;
}

export interface Insights {
  todayIndex: number;
  todayEvents: ScheduleEvent[];
  todayMinutes: number;
  todayFreeMinutes: number;
  todayLoad: DayLoad;
  todayMessage: string;
  todayFact: string;
  weekMinutes: number;
  weekFreeMinutes: number;
  perDay: DayStat[];
  busiest: DayStat;
  lightest: DayStat;
  conflicts: number;
  currentEvent: ScheduleEvent | null;
  nextEvent: ScheduleEvent | null;
  longestGap: (Interval & { minutes: number }) | null;
  tips: string[];
  encouragement: string;
}

const DAY_MINUTES = 24 * 60;
const WINDOW_START = 6 * 60;
const WINDOW_END = 23 * 60;

const ENCOURAGEMENTS = [
  "Kamu tidak harus menyelesaikan semuanya hari ini.",
  "Istirahat bukan kemunduran, itu bagian dari ritme.",
  "Satu langkah kecil tetap kemajuan.",
  "Jadwal yang longgar juga jadwal yang sehat.",
  "Tubuhmu juga punya agenda: pulih.",
];

function mergeBusy(segments: EventSegment[]): Interval[] {
  const intervals = segments
    .map((segment) => ({
      start: Math.max(0, segment.start),
      end: Math.min(DAY_MINUTES, segment.start + segment.duration),
    }))
    .filter((interval) => interval.end > interval.start)
    .sort((a, b) => a.start - b.start);

  const merged: Interval[] = [];
  for (const interval of intervals) {
    const last = merged[merged.length - 1];
    if (last && interval.start <= last.end) {
      last.end = Math.max(last.end, interval.end);
    } else {
      merged.push({ ...interval });
    }
  }
  return merged;
}

function minutesOfDay(events: ScheduleEvent[], day: number): number {
  return mergeBusy(segmentsForDay(events, day)).reduce(
    (total, interval) => total + (interval.end - interval.start),
    0,
  );
}

function uniqueEventsForDay(events: ScheduleEvent[], day: number): ScheduleEvent[] {
  const seen = new Map<string, { event: ScheduleEvent; start: number }>();
  for (const segment of segmentsForDay(events, day)) {
    const current = seen.get(segment.event.id);
    if (!current || segment.start < current.start) {
      seen.set(segment.event.id, {
        event: segment.event,
        start: segment.start,
      });
    }
  }
  return [...seen.values()]
    .sort((a, b) => a.start - b.start)
    .map((item) => item.event);
}

function longestGapOfDay(events: ScheduleEvent[], day: number) {
  const busy = mergeBusy(segmentsForDay(events, day))
    .filter((interval) => interval.end > WINDOW_START && interval.start < WINDOW_END)
    .map((interval) => ({
      start: Math.max(interval.start, WINDOW_START),
      end: Math.min(interval.end, WINDOW_END),
    }));

  const gaps: Interval[] = [];
  let cursor = WINDOW_START;
  for (const interval of busy) {
    if (interval.start > cursor) {
      gaps.push({ start: cursor, end: interval.start });
    }
    cursor = Math.max(cursor, interval.end);
  }
  if (cursor < WINDOW_END) gaps.push({ start: cursor, end: WINDOW_END });

  gaps.sort((a, b) => b.end - b.start - (a.end - a.start));
  const gap = gaps[0];
  return gap ? { ...gap, minutes: gap.end - gap.start } : null;
}

function loadFor(minutes: number, count: number): DayLoad {
  if (count === 0 || minutes === 0) return "kosong";
  if (minutes > 420 || count >= 6) return "padat";
  if (minutes < 180) return "longgar";
  return "seimbang";
}

function messageFor(load: DayLoad, count: number, minutes: number): string {
  if (load === "kosong") {
    return "Hari ini kosong. Tidak apa-apa—pakai untuk recharge, atau sisihkan 30 menit untuk menyiapkan besok.";
  }
  if (load === "longgar") {
    return `Hari ini longgar: ${count} kegiatan, ${hoursLabel(minutes)}. Sisakan ruang untuk istirahat, jangan diisi semua.`;
  }
  if (load === "seimbang") {
    return `Hari ini seimbang: ${count} kegiatan, ${hoursLabel(minutes)}. Jaga jeda, makan tepat waktu, dan minum air.`;
  }
  return `Hari ini padat: ${count} kegiatan, ${hoursLabel(minutes)}. Sisipkan jeda 10–15 menit, jangan skip makan, dan tidur cukup.`;
}

export function buildInsights(
  events: ScheduleEvent[],
  conflicts: number,
  now = new Date(),
): Insights {
  const todayIndex = (now.getDay() + 6) % 7;
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const todayEvents = uniqueEventsForDay(events, todayIndex);
  const todaySegments = segmentsForDay(events, todayIndex).sort(
    (a, b) => a.start - b.start,
  );

  const perDay: DayStat[] = DAYS_SHORT.map((_, day) => ({
    day,
    minutes: minutesOfDay(events, day),
    count: uniqueEventsForDay(events, day).length,
  }));

  const todayStat = perDay[todayIndex];
  const todayLoad = loadFor(todayStat.minutes, todayStat.count);
  const weekMinutes = perDay.reduce((total, stat) => total + stat.minutes, 0);
  const weekFreeMinutes = 7 * DAY_MINUTES - weekMinutes;

  const currentSegment =
    todaySegments.find(
      (segment) =>
        segment.start <= nowMinutes &&
        segment.start + segment.duration > nowMinutes,
    ) ?? null;
  const nextSegment =
    todaySegments.find((segment) => segment.start > nowMinutes) ?? null;
  const currentEvent = currentSegment?.event ?? null;
  const nextEvent = nextSegment?.event ?? null;
  const longestGap = longestGapOfDay(events, todayIndex);

  const factParts: string[] = [];
  if (currentSegment) {
    factParts.push(
      `Sedang berlangsung: ${currentSegment.event.title}${
        currentSegment.part === "end"
          ? ` (lanjutan dari ${DAYS[(todayIndex + 6) % 7]})`
          : ""
      } sampai ${fmtTime(currentSegment.start + currentSegment.duration)}.`,
    );
  } else if (nextSegment) {
    factParts.push(
      `Berikutnya: ${nextSegment.event.title} pukul ${fmtTime(
        nextSegment.start,
      )}.`,
    );
  } else if (todayEvents.length > 0) {
    factParts.push("Tidak ada kegiatan lagi hari ini.");
  } else {
    factParts.push("Hari ini kosong. Momen bagus untuk istirahat atau hal kecil yang tertunda.");
  }
  if (longestGap && longestGap.minutes >= 60) {
    factParts.push(
      `Jeda terpanjang ${hoursLabel(longestGap.minutes)} (${fmtTime(
        longestGap.start,
      )}–${fmtTime(longestGap.end)}).`,
    );
  }

  const busiest = perDay.reduce((best, stat) =>
    stat.minutes > best.minutes ? stat : best,
  );
  const lightest = perDay.reduce((best, stat) =>
    stat.minutes < best.minutes ? stat : best,
  );

  const tips: string[] = [];
  if (conflicts > 0) {
    tips.push(
      `Ada ${conflicts} jadwal bentrok. Minta AI merapikan atau geser blok yang paling longgar.`,
    );
  }
  const busyDays = perDay.filter((stat) => stat.minutes > 420);
  if (busyDays.length > 0) {
    tips.push(
      `${busyDays
        .map((stat) => DAYS_SHORT[stat.day])
        .join(", ")} cukup padat (>7 jam). Pertimbangkan memindahkan satu kegiatan.`,
    );
  }
  if (events.some((event) => event.start >= 21 * 60)) {
    tips.push("Ada kegiatan mulai 21.00 atau lebih. Jaga waktu tidur tetap cukup.");
  }
  if (events.some((event) => event.start < 6 * 60 + 30)) {
    tips.push("Ada kegiatan sebelum 06.30. Pastikan tidur malam tidak dikorbankan.");
  }
  if (events.length > 0 && events.every((event) => event.kind === "fixed")) {
    tips.push(
      "Semua jadwal masih tetap. Tandai beberapa sebagai fleksibel agar AI punya ruang merapikan.",
    );
  }
  if (weekFreeMinutes < 20 * 60) {
    tips.push(
      `Sisa waktu kosong minggu ini hanya ${hoursLabel(
        weekFreeMinutes,
      )}. Sisakan satu blok benar-benar kosong.`,
    );
  }
  if (
    todayStat.minutes >= 300 &&
    (!longestGap || longestGap.minutes < 30)
  ) {
    tips.push("Hari ini nyaris tanpa jeda. Sisipkan minimal 15 menit istirahat.");
  }
  if (todayStat.minutes === 0) {
    tips.push("Hari kosong bisa dipakai untuk olahraga ringan atau menyiapkan besok.");
  }

  return {
    todayIndex,
    todayEvents,
    todayMinutes: todayStat.minutes,
    todayFreeMinutes: DAY_MINUTES - todayStat.minutes,
    todayLoad,
    todayMessage: messageFor(todayLoad, todayStat.count, todayStat.minutes),
    todayFact: factParts.join(" "),
    weekMinutes,
    weekFreeMinutes,
    perDay,
    busiest,
    lightest,
    conflicts,
    currentEvent,
    nextEvent,
    longestGap,
    tips: [...new Set(tips)].slice(0, 4),
    encouragement: ENCOURAGEMENTS[todayIndex % ENCOURAGEMENTS.length],
  };
}
