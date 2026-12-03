import {
  CATEGORY_META,
  type Category,
  type NewEventInput,
  type PlanOption,
  type ScheduleEvent,
} from "./types";
import { DAYS, fmtRange } from "./time";

const DAY_INDEX: Record<string, number> = {
  senin: 0,
  selasa: 1,
  rabu: 2,
  kamis: 3,
  jumat: 4,
  sabtu: 5,
  minggu: 6,
};

const DELETE_PATTERN =
  /\b(hapus\w*|kosong\w*|hilang\w*|buang|clear|remove)\b/;

const ADD_PATTERN =
  /\b(tambah(?:kan|in)?|buat(?:kan)?|masukkan|schedule|add)\b/;

const EVENT_WORD_PATTERN =
  /\b(jadwal|agenda|kegiatan|kerja|shift|kuliah|kelas|olahraga|gym|belajar|rapat|meeting|tidur|makan|nongkrong)\b/;

const CATEGORY_HINTS: [RegExp, Category][] = [
  [/\b(kerja|kantor|shift|rapat|meeting)\b/, "kerja"],
  [/\b(kuliah|kelas|belajar|ujian|les)\b/, "kuliah"],
  [/\b(olahraga|gym|ngegym|lari|futsal|renang|sepeda)\b/, "olahraga"],
  [/\b(tidur|istirahat)\b/, "istirahat"],
  [/\b(makan|nongkrong|kumpul|main)\b/, "sosial"],
];

function removalTargets(instruction: string, events: ScheduleEvent[]) {
  const text = normalize(instruction);
  const titles = new Set<string>();

  for (const title of new Set(events.map((event) => event.title))) {
    const needle = title.toLowerCase();
    if (needle.length >= 2 && text.includes(needle)) titles.add(title);
  }

  const categories = new Set<Category>();
  for (const [pattern, category] of CATEGORY_HINTS) {
    if (pattern.test(text)) categories.add(category);
  }

  return { titles, categories };
}

const DAY_PATTERN =
  /\b(?:hari\s+(senin|selasa|rabu|kamis|jumat|jum'at|sabtu|minggu)|(senin|selasa|rabu|kamis|jumat|jum'at|sabtu))\b/;

const SCHEDULE_PATTERN =
  /\b(jadwal|agenda|senin|selasa|rabu|kamis|jumat|jum'at|sabtu|minggu|jam|pukul|pagi|siang|sore|malam|geser|pindah\w*|susun\w*|atur|rapi\w*|kosong\w*|hapus\w*|hilang\w*|buang|libur|senggang|padat|bentrok|kerja|kuliah|kelas|olahraga|gym|belajar|tidur|istirahat|makan|rapat|meeting|prioritas|rutin)\b/;

function normalize(instruction: string): string {
  return instruction.toLowerCase().replace(/\s+/g, " ").trim();
}

export function hasRemovalIntent(instruction: string): boolean {
  return DELETE_PATTERN.test(normalize(instruction));
}

export function hasAddIntent(instruction: string): boolean {
  const text = normalize(instruction);
  return (
    ADD_PATTERN.test(text) &&
    EVENT_WORD_PATTERN.test(text) &&
    !DELETE_PATTERN.test(text)
  );
}

function toMinutes(
  hour: number,
  minute: number,
  suffix?: string,
): number | null {
  if (hour < 0 || hour > 24 || minute < 0 || minute > 59) return null;
  let h = hour;
  const marker = suffix ?? "";

  if (marker === "pagi" && h === 12) h = 0;
  if (marker === "siang" && h < 11) h += 12;
  if (marker === "sore" && h >= 1 && h < 12) h += 12;
  if (marker === "malam") {
    if (h === 12) h = 0;
    else if (h >= 7 && h < 12) h += 12;
  }

  const total = h * 60 + minute;
  return total <= 1440 ? total : null;
}

function parseTimeRange(text: string): { start: number; duration: number } | null {
  const startMatch = text.match(
    /(?:dari\s+)?(?:jam|pukul)\s*(\d{1,2})(?:[:.](\d{2}))?\s*(pagi|siang|sore|malam)?/,
  );
  if (!startMatch) return null;

  const start = toMinutes(
    Number(startMatch[1]),
    Number(startMatch[2] ?? 0),
    startMatch[3],
  );
  if (start === null) return null;

  const endMatch = text.match(
    /(?:hingga|sampai|s\/d|s\.d\.|sampai\s+dengan|-|–)\s*(?:jam|pukul)?\s*(\d{1,2})(?:[:.](\d{2}))?\s*(pagi|siang|sore|malam)?/,
  );

  let duration = 60;
  if (endMatch) {
    const end = toMinutes(
      Number(endMatch[1]),
      Number(endMatch[2] ?? 0),
      endMatch[3],
    );
    if (end !== null) {
      if (end > start) duration = end - start;
      else if (end < start) duration = 24 * 60 - start + end;
      else duration = 24 * 60;
    }
  }

  if (duration < 15) duration = 60;
  if (duration > 720) duration = 720;

  return { start, duration };
}

function extractTitle(text: string): string {
  let title = text;
  title = title.replace(
    /^\s*(tolong\s+)?(tambahkan|tambahin|tambah|buatkan|buat|masukkan|schedule|add)\s+/i,
    "",
  );
  title = title.replace(/^\s*(jadwal|agenda|kegiatan)\s+/i, "");

  const cut = title.search(
    /\b(di\s+setiap|pada\s+setiap|setiap|tiap|harian|hari\s+kerja|akhir\s+pekan|weekend|di\s+hari|pada\s+hari|hari\s+[a-z]+|senin|selasa|rabu|kamis|jumat|jum'at|sabtu|minggu|dari\s+jam|mulai\s+jam|jam\s+\d|pukul\s+\d|tanggal)\b/i,
  );
  if (cut === 0) title = "";
  else if (cut > 0) title = title.slice(0, cut);

  title = title
    .replace(/\b(di|pada|setiap|tiap|hari)\s*$/i, "")
    .trim()
    .replace(/[.,;:!?]+$/g, "")
    .trim();
  if (!title) return "Jadwal baru";
  return title.charAt(0).toUpperCase() + title.slice(1);
}

function inferCategory(title: string, text: string): Category {
  const source = `${title} ${text}`.toLowerCase();
  for (const [pattern, category] of CATEGORY_HINTS) {
    if (pattern.test(source)) return category;
  }
  return "lainnya";
}

function parseDays(text: string): number[] {
  if (
    /\b(akhir\s+pekan|weekend|sabtu\s*(?:dan|&|-|\/)\s*minggu)\b/.test(text)
  ) {
    return [5, 6];
  }

  if (
    /\b(hari\s+kerja|weekdays?|senin\s*(?:-|–|—|sampai|s\/d|s\.d\.|hingga|sampai\s+dengan)\s*jumat)\b/.test(
      text,
    )
  ) {
    return [0, 1, 2, 3, 4];
  }

  if (
    /\b(setiap|tiap|tiap-tiap)\s+hari\b(?!\s*(?:senin|selasa|rabu|kamis|jumat|jum'at|sabtu|minggu))|\bharian\b|\bdaily\b/.test(
      text,
    )
  ) {
    return [0, 1, 2, 3, 4, 5, 6];
  }

  const names = text.match(
    /(senin|selasa|rabu|kamis|jumat|jum'at|sabtu|minggu)/g,
  );
  if (!names) return [];
  return [
    ...new Set(
      names
        .map((name) => DAY_INDEX[name.replace("'", "")])
        .filter((day): day is number => day !== undefined),
    ),
  ];
}

export function parseAddEvents(instruction: string): NewEventInput[] {
  const text = normalize(instruction);
  if (!hasAddIntent(text)) return [];

  const days = parseDays(text);
  if (days.length === 0) return [];

  const range = parseTimeRange(text);
  if (!range) return [];

  const title = extractTitle(text);
  const category = inferCategory(title, text);
  const meta = CATEGORY_META[category];
  const kind = category === "kerja" || category === "kuliah" ? "fixed" : "flexible";

  return days.map((day) => ({
    title,
    emoji: meta.emoji,
    category,
    day,
    start: range.start,
    duration: range.duration,
    kind,
    priority: 2,
    allowMove: kind === "fixed" ? true : undefined,
    window: kind === "flexible" ? { days, from: 0, to: 24 * 60 } : undefined,
  }));
}

export function buildAddPlans(
  added: NewEventInput[],
  events: ScheduleEvent[] = [],
): PlanOption[] {
  if (added.length === 0) {
    return [
      {
        id: "local-add-empty",
        title: "Tambah jadwal",
        vibe: "Perlu detail hari dan jam",
        summary:
          "Aku belum bisa membaca hari atau jam untuk jadwal baru, jadi tidak ada yang diubah.",
        placements: [],
        removeIds: [],
        added: [],
        warnings: [
          "Sebutkan hari dan jam, contoh: “tambah jadwal kerja Senin jam 09.00 sampai 16.00”.",
        ],
      },
    ];
  }

  const warnings = new Set<string>();
  const existing = events.map((event) => ({
    title: event.title,
    day: event.day,
    start: event.start,
    duration: event.duration,
  }));

  for (const item of added) {
    const overlap = existing.filter(
      (event) =>
        event.day === item.day &&
        item.start < event.start + event.duration &&
        event.start < item.start + item.duration,
    );
    for (const conflict of overlap) {
      warnings.add(
        `Bentrok dengan ${conflict.title} (${DAYS[item.day]} ${fmtRange(conflict.start, conflict.duration)}).`,
      );
    }
    existing.push({
      title: item.title,
      day: item.day,
      start: item.start,
      duration: item.duration,
    });
  }

  return [
    {
      id: "local-add",
      title: "Tambah jadwal",
      vibe: "Sesuai permintaanmu",
      summary: `${added.length} jadwal baru akan ditambahkan.`,
      placements: [],
      removeIds: [],
      added,
      warnings: [...warnings],
    },
  ];
}

export function isSchedulingInstruction(instruction: string): boolean {
  const text = normalize(instruction);
  if (!text) return true;
  if (DELETE_PATTERN.test(text)) return true;
  return SCHEDULE_PATTERN.test(text);
}

export function buildOutOfScopePlans(): PlanOption[] {
  return [
    {
      id: "local-out-of-scope",
      title: "Di luar jadwal",
      vibe: "Tidak ada perubahan",
      summary:
        "Permintaan itu tidak berkaitan dengan jadwal, jadi tidak ada yang diubah.",
      placements: [],
      removeIds: [],
      warnings: [
        "Coba tulis arahan seperti “geser olahraga ke pagi” atau “kosongkan jadwal Kamis jam 13.00”.",
      ],
    },
  ];
}

export function parseRemovalIds(
  instruction: string,
  events: ScheduleEvent[],
): string[] {
  const text = normalize(instruction);
  if (!text || !DELETE_PATTERN.test(text)) return [];

  const dayMatch = text.match(DAY_PATTERN);
  let day: number | null = null;
  if (dayMatch) {
    const dayName = (dayMatch[1] ?? dayMatch[2] ?? "").replace("'", "");
    day = DAY_INDEX[dayName] ?? null;
  }

  const timeMatch =
    text.match(/\b(?:jam|pukul)\s*(\d{1,2})(?:[:.](\d{2}))?/) ??
    text.match(/\b(\d{1,2})[:.](\d{2})\b/);

  let targetStart: number | null = null;
  if (timeMatch) {
    const hours = Number(timeMatch[1]);
    const minutes = Number(timeMatch[2] ?? 0);
    if (hours >= 0 && hours <= 24 && minutes >= 0 && minutes < 60) {
      targetStart = hours * 60 + minutes;
    }
  }

  const targets = removalTargets(text, events);
  const hasTargets = targets.titles.size > 0 || targets.categories.size > 0;
  const allDays = /\b(semua|seluruh)\b/.test(text);

  if (day === null && targetStart !== null && !allDays) return [];
  if (day === null && !allDays && !hasTargets) return [];

  return events
    .filter((event) => {
      if (day !== null && event.day !== day) return false;
      if (targetStart !== null) {
        if (day === null) return false;
        const overlaps =
          event.start < targetStart + 60 &&
          event.start + event.duration > targetStart;
        if (!overlaps) return false;
      }
      if (!hasTargets) return true;
      return (
        targets.titles.has(event.title) ||
        targets.categories.has(event.category)
      );
    })
    .map((event) => event.id);
}

export function buildRemovalPlans(removeIds: string[]): PlanOption[] {
  const unique = [...new Set(removeIds)];

  if (unique.length === 0) {
    return [
      {
        id: "local-remove-empty",
        title: "Tidak ada yang cocok",
        vibe: "Perintah hapus",
        summary:
          "Tidak ada jadwal yang cocok dengan hari atau jam pada permintaanmu.",
        placements: [],
        removeIds: [],
        warnings: [
          "Sebutkan hari (misal Kamis) dan jam (misal 13.00), atau cek lagi jadwal yang mau dihapus.",
        ],
      },
    ];
  }

  return [
    {
      id: "local-remove",
      title: "Hapus jadwal",
      vibe: "Sesuai permintaanmu",
      summary: `${unique.length} jadwal akan dihapus. Jadwal lain tidak diubah.`,
      placements: [],
      removeIds: unique,
      warnings: [],
    },
  ];
}
