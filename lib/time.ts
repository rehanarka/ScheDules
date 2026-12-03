export const DAYS = [
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
  "Minggu",
];

export const DAYS_SHORT = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

export const HOUR = 60;
export const MINUTES_PER_DAY = 24 * HOUR;

export function pad(n: number): string {
  return n.toString().padStart(2, "0");
}

export function fmtTime(minutes: number): string {
  if (minutes >= MINUTES_PER_DAY) return "24:00";
  const safe = Math.max(0, minutes);
  return `${pad(Math.floor(safe / 60))}:${pad(safe % 60)}`;
}

export function fmtRange(start: number, duration: number): string {
  return `${fmtTime(start)}–${fmtTime(start + duration)}`;
}

export function parseTime(value: string): number | null {
  const match = /^(\d{1,2})[:.](\d{2})$/.exec(value.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 24 || minutes > 59) return null;
  const total = hours * 60 + minutes;
  if (total > MINUTES_PER_DAY) return null;
  return total;
}

export function snap(minutes: number, step = 15): number {
  return Math.round(minutes / step) * step;
}

export function clampTime(minutes: number, duration: number): number {
  return Math.min(Math.max(0, minutes), MINUTES_PER_DAY - duration);
}

export function durationLabel(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hours && mins) return `${hours} j ${mins} mnt`;
  if (hours) return `${hours} jam`;
  return `${mins} mnt`;
}

export function hoursLabel(minutes: number): string {
  return `${(minutes / 60).toFixed(1).replace(".", ",")} j`;
}

export const MONTHS_ID = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

export function weekStart(date = new Date()): Date {
  const start = new Date(date);
  const offset = (start.getDay() + 6) % 7;
  start.setDate(start.getDate() - offset);
  start.setHours(0, 0, 0, 0);
  return start;
}

export function weekDates(date = new Date()): Date[] {
  const start = weekStart(date);
  return Array.from({ length: 7 }, (_, index) => {
    const day = new Date(start);
    day.setDate(start.getDate() + index);
    return day;
  });
}

export function formatDayDate(date: Date): string {
  return `${date.getDate()} ${MONTHS_ID[date.getMonth()]}`;
}

export function formatWeekRange(dates: Date[]): string {
  if (dates.length === 0) return "";
  const start = dates[0];
  const end = dates[dates.length - 1];
  const startMonth = MONTHS_ID[start.getMonth()];
  const endMonth = MONTHS_ID[end.getMonth()];
  if (start.getMonth() === end.getMonth()) {
    return `${start.getDate()}–${end.getDate()} ${endMonth} ${end.getFullYear()}`;
  }
  return `${start.getDate()} ${startMonth} – ${end.getDate()} ${endMonth} ${end.getFullYear()}`;
}
