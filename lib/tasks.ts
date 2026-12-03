import { DAYS, MONTHS_ID, pad } from "./time";

export function todayISO(date = new Date()): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function parseISODate(iso: string): Date {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(year, month - 1, day);
}

export function diffDays(fromISO: string, toISO: string): number {
  const [fy, fm, fd] = fromISO.split("-").map(Number);
  const [ty, tm, td] = toISO.split("-").map(Number);
  const from = Date.UTC(fy, fm - 1, fd);
  const to = Date.UTC(ty, tm - 1, td);
  return Math.round((to - from) / 86_400_000);
}

export function formatDue(iso: string, today = todayISO()): string {
  const diff = diffDays(today, iso);
  if (diff === 0) return "Hari ini";
  if (diff === 1) return "Besok";
  if (diff === -1) return "Kemarin";
  if (diff < -1) return `Terlambat ${Math.abs(diff)} hari`;
  if (diff <= 7) return `${diff} hari lagi`;
  const date = parseISODate(iso);
  return `${date.getDate()} ${MONTHS_ID[date.getMonth()]}`;
}

export function formatLongDate(date = new Date()): string {
  const dayIndex = (date.getDay() + 6) % 7;
  return `${DAYS[dayIndex]}, ${date.getDate()} ${MONTHS_ID[date.getMonth()]} ${date.getFullYear()}`;
}

export function greetingFor(hour: number): string {
  if (hour < 11) return "Selamat pagi";
  if (hour < 15) return "Selamat siang";
  if (hour < 19) return "Selamat sore";
  return "Selamat malam";
}
