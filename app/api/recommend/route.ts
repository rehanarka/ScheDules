import { NextResponse } from "next/server";
import { fmtTime } from "@/lib/time";
import {
  buildPlans,
  normalizePlacements,
  STYLE_ORDER,
  type PlanStyle,
} from "@/lib/planner";
import {
  buildAddPlans,
  buildOutOfScopePlans,
  buildRemovalPlans,
  hasAddIntent,
  hasRemovalIntent,
  isSchedulingInstruction,
  parseAddEvents,
  parseRemovalIds,
} from "@/lib/instruction";
import {
  CATEGORY_META,
  type NewEventInput,
  type PlanOption,
  type ScheduleEvent,
} from "@/lib/types";

export const maxDuration = 120;

const API_KEY =
  process.env.AI_API_KEY ?? process.env.OPENAI_API_KEY ?? process.env.OPENROUTER_API_KEY ?? "";
const BASE_URL = (process.env.AI_BASE_URL ?? "https://api.openai.com/v1").replace(/\/+$/, "");
const MODEL = process.env.AI_MODEL ?? "gpt-4o-mini";
const REASONING_EFFORT = process.env.AI_REASONING_EFFORT?.trim() ?? "";
const configuredTimeout = Number(process.env.AI_TIMEOUT_MS);
const AI_TIMEOUT_MS =
  Number.isFinite(configuredTimeout) && configuredTimeout >= 5_000
    ? configuredTimeout
    : 90_000;
const configuredMaxTokens = Number(process.env.AI_MAX_TOKENS);
const AI_MAX_TOKENS =
  Number.isFinite(configuredMaxTokens) && configuredMaxTokens >= 256
    ? configuredMaxTokens
    : 0;

const CATEGORIES = new Set([
  "kerja",
  "kuliah",
  "olahraga",
  "istirahat",
  "sosial",
  "lainnya",
]);

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const num = typeof value === "number" ? Math.round(value) : Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, num));
}

function normalizeEvents(input: unknown): ScheduleEvent[] {
  if (!Array.isArray(input)) return [];
  const result: ScheduleEvent[] = [];
  for (const item of input) {
    if (!item || typeof item !== "object") continue;
    const raw = item as Record<string, unknown>;
    if (typeof raw.id !== "string" || !raw.id) continue;
    if (typeof raw.title !== "string" || !raw.title.trim()) continue;

    const duration = clampInt(raw.duration, 5, 24 * 60, 60);
    const event: ScheduleEvent = {
      id: raw.id,
      title: raw.title.slice(0, 80),
      category: CATEGORIES.has(String(raw.category))
        ? (raw.category as ScheduleEvent["category"])
        : "lainnya",
      emoji: typeof raw.emoji === "string" ? raw.emoji.slice(0, 4) : "✨",
      day: clampInt(raw.day, 0, 6, 0),
      start: clampInt(raw.start, 0, 24 * 60 - duration, 9 * 60),
      duration,
      kind: raw.kind === "fixed" ? "fixed" : "flexible",
      allowMove: raw.allowMove === false ? false : undefined,
      priority: clampInt(raw.priority, 1, 3, 2) as ScheduleEvent["priority"],
      note: typeof raw.note === "string" ? raw.note.slice(0, 200) : undefined,
    };

    if (raw.window && typeof raw.window === "object") {
      const window = raw.window as Record<string, unknown>;
      const days = Array.isArray(window.days)
        ? Array.from(
            new Set(
              window.days
                .map((day) => clampInt(day, 0, 6, 0))
                .filter((day) => day >= 0 && day <= 6),
            ),
          ).sort((a, b) => a - b)
        : [];
      const from = clampInt(window.from, 0, 24 * 60, 6 * 60);
      const to = clampInt(window.to, from, 24 * 60, 23 * 60);
      if (days.length > 0) event.window = { days, from, to };
    }

    result.push(event);
  }
  return result;
}

function endLabel(start: number, duration: number): string {
  const end = start + duration;
  if (end <= 24 * 60) return fmtTime(end);
  return `${fmtTime(end - 24 * 60)}+1`;
}

function describeEvent(event: ScheduleEvent): string {
  const kind =
    event.kind === "fixed" ? (event.allowMove === false ? "T" : "T+") : "F";
  const base = `${event.id}|${event.title}|${event.category}|${kind}|${event.day}|${fmtTime(event.start)}-${endLabel(event.start, event.duration)}|${event.duration}`;
  if (event.kind !== "flexible") return base;
  const window = event.window ?? { days: [0, 1, 2, 3, 4, 5, 6], from: 6 * 60, to: 23 * 60 };
  return `${base}|${window.days.join("")}|${fmtTime(window.from)}-${fmtTime(window.to)}`;
}

function buildMessages(events: ScheduleEvent[], instruction: string) {
  const fixed = events.filter((event) => event.kind === "fixed");
  const flexible = events.filter((event) => event.kind === "flexible");

  const system = `Kamu penjadwal. Balas hanya JSON valid, tanpa markdown.
Legenda baris: id|judul|kategori|jenis|hari|jam|durasi-menit[|hari-boleh|jendela-jam].
jenis: T=jadwal tetap terkunci, T+=tetap tapi boleh dipindah hanya saat bentrok, F=fleksibel. hari 0=Senin .. 6=Minggu. jam+1 berarti selesai besoknya (shift malam).
Aturan:
1. Jangan buat jadwal saling tumpang tindih.
2. T tidak boleh dipindah. T+ hanya dipindah bila bentrok, utuh, geseran sekecil mungkin.
3. Durasi tidak berubah. F hanya di dalam jendelanya.
4. Hindari 23:00-06:00. Jangan buat kegiatan baru di hari Minggu.
5. Tulis placements HANYA untuk jadwal yang posisinya berubah. Yang tetap di tempat tidak perlu ditulis.
6. Jika pengguna minta menghapus/mengosongkan jadwal, isi "remove" dengan id terkait; placements boleh kosong.
7. Jika permintaan tidak berkaitan dengan jadwal, jangan ubah apa pun: placements dan remove kosong, jelaskan di summary.
8. Jika pengguna minta menambah jadwal, isi "add":[{"title":"Kerja","day":0,"start":"09:00","end":"16:00","category":"kerja","kind":"fixed"}]. Untuk permintaan berulang ("setiap hari", "Senin–Jumat", "akhir pekan"), buat satu entri per hari. Kegiatan non-kerja/non-kuliah (gym, olahraga, istirahat, sosial) pakai "flexible". Jangan mengarang jadwal yang tidak diminta.
9. Buat 3 opsi dengan gaya berbeda: Pagi Fokus, Seimbang, Sore Santai.
JSON: {"plans":[{"title":"","vibe":"","summary":"","remove":[],"add":[],"placements":[{"id":"","day":0,"start":"09:00","note":""}]}]}`;

  const user = [
    "TETAP:",
    fixed.length ? fixed.map(describeEvent).join("\n") : "-",
    "",
    "FLEKSIBEL:",
    flexible.length ? flexible.map(describeEvent).join("\n") : "-",
    "",
    instruction ? `ARAHAN: ${instruction}` : "ARAHAN: (tidak ada, susun ulang yang nyaman)",
    "",
    "Balas 3 opsi sesuai aturan.",
  ].join("\n");

  return [
    { role: "system", content: system },
    { role: "user", content: user },
  ];
}

async function callChat(
  messages: { role: string; content: string }[],
  options: { jsonMode: boolean; reasoning: boolean },
): Promise<string> {
  const body: Record<string, unknown> = {
    model: MODEL,
    messages,
    temperature: 0.35,
  };
  if (options.jsonMode) body.response_format = { type: "json_object" };
  if (options.reasoning && REASONING_EFFORT) body.reasoning_effort = REASONING_EFFORT;
  if (AI_MAX_TOKENS) body.max_tokens = AI_MAX_TOKENS;

  const response = await fetch(`${BASE_URL}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${API_KEY}`,
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(AI_TIMEOUT_MS),
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    const error = new Error(`HTTP ${response.status}: ${detail.slice(0, 200)}`);
    (error as Error & { status?: number }).status = response.status;
    throw error;
  }

  const data = await response.json();
  const content = data?.choices?.[0]?.message?.content;
  if (typeof content !== "string" || !content.trim()) {
    throw new Error("Balasan AI kosong");
  }
  return content;
}

async function requestCompletion(
  messages: { role: string; content: string }[],
): Promise<string> {
  const attempts = [
    { jsonMode: true, reasoning: true },
    { jsonMode: false, reasoning: true },
    { jsonMode: false, reasoning: false },
  ];

  let lastError: unknown;

  for (const attempt of attempts) {
    try {
      return await callChat(messages, attempt);
    } catch (error) {
      lastError = error;
      const status = (error as { status?: number }).status;
      const name = (error as { name?: string }).name;

      if (name === "TimeoutError" || name === "AbortError") throw error;
      if (status === undefined) {
        return callChat(messages, attempt);
      }
      if (status === 502 || status === 503 || status === 504) {
        await new Promise((resolve) => setTimeout(resolve, 800));
        return callChat(messages, attempt);
      }
      if (status !== 400 && status !== 404 && status !== 422) throw error;
    }
  }

  throw lastError;
}

function extractJson(text: string): unknown {
  const cleaned = text
    .trim()
    .replace(/^```(?:json)?/i, "")
    .replace(/```$/, "")
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

function startToMinutes(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return Math.round(value);
  if (typeof value !== "string") return null;
  const match = /^(\d{1,2})[:.](\d{2})$/.exec(value.trim());
  if (!match) return null;
  const minutes = Number(match[1]) * 60 + Number(match[2]);
  return minutes >= 0 && minutes <= 24 * 60 ? minutes : null;
}

function toAddedEvents(rawAdd: unknown): NewEventInput[] {
  if (!Array.isArray(rawAdd)) return [];
  const result: NewEventInput[] = [];

  for (const item of rawAdd) {
    if (!item || typeof item !== "object") continue;
    const raw = item as Record<string, unknown>;
    if (typeof raw.title !== "string" || !raw.title.trim()) continue;

    const start = startToMinutes(raw.start);
    if (start === null) continue;

    const end = startToMinutes(raw.end ?? raw.endTime);
    let duration = clampInt(raw.duration, 15, 720, 60);
    if (end !== null) {
      duration =
        end > start
          ? end - start
          : end < start
            ? 24 * 60 - start + end
            : 24 * 60;
    }
    duration = Math.min(720, Math.max(15, duration));
    if (start >= 24 * 60) continue;

    const category = (
      CATEGORIES.has(String(raw.category)) ? raw.category : "lainnya"
    ) as ScheduleEvent["category"];
    const meta = CATEGORY_META[category];

    result.push({
      title: raw.title.trim().slice(0, 80),
      emoji: meta.emoji,
      category,
      day: clampInt(raw.day, 0, 6, 0),
      start,
      duration,
      kind: raw.kind === "flexible" ? "flexible" : "fixed",
      priority: 2,
      allowMove: true,
    });
  }

  return result;
}

function toPlanOptions(events: ScheduleEvent[], raw: unknown): PlanOption[] {
  const container = raw as { plans?: unknown } | null;
  if (!container || !Array.isArray(container.plans)) return [];

  const options: PlanOption[] = [];

  container.plans.forEach((item, index) => {
    if (!item || typeof item !== "object") return;
    const plan = item as Record<string, unknown>;
    const rawPlacements = Array.isArray(plan.placements) ? plan.placements : [];
    const rawRemove = Array.isArray(plan.remove)
      ? plan.remove.filter((id): id is string => typeof id === "string")
      : [];
    const removeIds = [
      ...new Set(rawRemove.filter((id) => events.some((event) => event.id === id))),
    ];
    const additions = toAddedEvents(plan.add);

    if (
      rawPlacements.length === 0 &&
      removeIds.length === 0 &&
      additions.length === 0
    ) {
      return;
    }

    const style: PlanStyle = STYLE_ORDER[index % STYLE_ORDER.length];
    const parsedPlacements = rawPlacements
      .map((placement) => {
        if (!placement || typeof placement !== "object") return null;
        const entry = placement as Record<string, unknown>;
        const start = startToMinutes(entry.start);
        if (start === null) return null;
        return {
          id: entry.id,
          day: entry.day,
          start,
          note: entry.note,
        };
      })
      .filter((placement): placement is NonNullable<typeof placement> => Boolean(placement));

    const { placements, warnings } =
      parsedPlacements.length > 0
        ? normalizePlacements(events, parsedPlacements, style)
        : { placements: [], warnings: [] };

    const flexibleCount = events.filter((event) => event.kind === "flexible").length;
    let flexibleMoved = 0;
    let fixedMoved = 0;

    for (const placement of placements) {
      const event = events.find((item) => item.id === placement.id);
      if (!event) continue;
      if (event.day === placement.day && event.start === placement.start) continue;
      if (event.kind === "fixed") fixedMoved += 1;
      else flexibleMoved += 1;
    }

    const fallbackSummary = [
      `${flexibleMoved} dari ${flexibleCount} jadwal fleksibel digeser.`,
      fixedMoved > 0
        ? `${fixedMoved} jadwal tetap ikut digeser agar tidak bentrok.`
        : "",
      removeIds.length > 0 ? `${removeIds.length} jadwal akan dihapus.` : "",
      additions.length > 0
        ? `${additions.length} jadwal baru akan ditambahkan.`
        : "",
    ]
      .filter(Boolean)
      .join(" ");

    options.push({
      id: `ai-plan-${index}`,
      title:
        typeof plan.title === "string" && plan.title.trim()
          ? plan.title.slice(0, 60)
          : `Opsi ${index + 1}`,
      vibe: typeof plan.vibe === "string" ? plan.vibe.slice(0, 80) : "",
      summary:
        typeof plan.summary === "string" && plan.summary.trim()
          ? plan.summary.slice(0, 200)
          : fallbackSummary,
      placements,
      removeIds,
      added: additions,
      warnings,
    });
  });

  return options;
}

export async function GET() {
  return NextResponse.json({ ai: Boolean(API_KEY), model: MODEL });
}

export async function POST(request: Request) {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Body bukan JSON valid" }, { status: 400 });
  }

  const body = (payload ?? {}) as Record<string, unknown>;
  const events = normalizeEvents(body.events);
  const instruction =
    typeof body.instruction === "string" ? body.instruction.slice(0, 300) : "";
  const trimmedInstruction = instruction.trim();

  if (trimmedInstruction && !isSchedulingInstruction(trimmedInstruction)) {
    return NextResponse.json({
      plans: buildOutOfScopePlans(),
      source: "local",
      message: "Permintaan di luar cakupan penjadwalan. Tidak ada jadwal yang diubah.",
    });
  }

  const removalIntent = hasRemovalIntent(trimmedInstruction);
  const removalIds = removalIntent
    ? parseRemovalIds(trimmedInstruction, events)
    : [];
  const addIntent = hasAddIntent(trimmedInstruction);
  const additions = addIntent ? parseAddEvents(trimmedInstruction) : [];

  const localPlans = removalIntent
    ? buildRemovalPlans(removalIds)
    : addIntent
      ? buildAddPlans(additions, events)
      : buildPlans(events);

  if (removalIntent) {
    return NextResponse.json({
      plans: localPlans,
      source: "local",
      message: "Perintah hapus diproses tanpa AI agar hemat kuota.",
    });
  }

  if (addIntent) {
    if (additions.length > 0) {
      return NextResponse.json({
        plans: localPlans,
        source: "local",
        message:
          "Jadwal baru dibuat lewat parser lokal agar hemat kuota AI.",
      });
    }
    if (!API_KEY) {
      return NextResponse.json({
        plans: localPlans,
        source: "local",
        message: "Sebutkan hari dan jam agar jadwal baru bisa dibuat.",
      });
    }
  }

  const movableCount = events.filter(
    (event) => event.kind === "flexible" || event.allowMove !== false,
  ).length;

  if (movableCount === 0 && !addIntent) {
    return NextResponse.json({
      plans: localPlans,
      source: "local",
      message:
        "Semua jadwal terkunci. AI butuh setidaknya satu jadwal Fleksibel atau Tetap yang boleh digeser.",
    });
  }

  if (!API_KEY) {
    return NextResponse.json({
      plans: localPlans,
      source: "local",
      message: "AI_API_KEY belum diisi. Rekomendasi dibuat oleh mesin lokal.",
    });
  }

  const messages = buildMessages(events, instruction);

  try {
    const content = await requestCompletion(messages);

    const aiPlans = toPlanOptions(events, extractJson(content));
    if (aiPlans.length === 0) throw new Error("Format balasan AI tidak dikenali");

    const plans = [...aiPlans];
    for (const fallback of localPlans) {
      if (plans.length >= 3) break;
      plans.push(fallback);
    }

    return NextResponse.json({ plans, source: "ai", model: MODEL });
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown";
    const timedOut = error instanceof Error && error.name === "TimeoutError";
    const status = (error as { status?: number }).status;
    const detail = timedOut
      ? "model AI kelamaan merespons, coba lagi atau pakai model yang lebih cepat"
      : status === 503
        ? "model AI sedang sibuk, coba lagi sebentar"
        : message.slice(0, 120);
    return NextResponse.json({
      plans: localPlans,
      source: "local",
      message: `AI gagal dipakai (${detail}). Rekomendasi lokal dipakai.`,
    });
  }
}
