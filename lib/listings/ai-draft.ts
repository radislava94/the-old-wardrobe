import type { CountryCode } from "../countries";

/**
 * Help-me-write stays off unless the server config says so.
 * `AI_DRAFT=on` together with `AI_GATEWAY_API_KEY` is the switch.
 * A gateway key without that switch is not approval. `AI_DRAFT=off` is an explicit disable.
 * The call uses a free text model. Photographs are attached only when a free vision model exists.
 */
export type AiEnv = {
  AI_DRAFT?: string;
  AI_GATEWAY_API_KEY?: string;
};

export type AiAvailability =
  | { available: false; reason: "disabled" | "unconfigured" }
  | { available: true; vision: boolean };

export type WritingSuggestion = {
  title: string;
  description: string;
};

export type AiFailureCode =
  | "ai-off"
  | "ai-unavailable"
  | "ai-timeout"
  | "ai-rate-limited"
  | "ai-no-credit"
  | "ai-invalid";

export type WritingDraftResult =
  | { ok: true; suggestion: WritingSuggestion }
  | { ok: false; error: { code: AiFailureCode | "unauthenticated" | "forbidden" } };

export type DraftPhoto = {
  id: string;
  status: "ready";
  contentType: "image/jpeg" | "image/png" | "image/webp";
  bytes: Uint8Array;
};

export type WritingFacts = {
  locale: CountryCode;
  title: string;
  story: string;
  category: string;
  size: string;
  brand: string;
  condition: string;
  city: string;
};

/**
 * No language model on the public gateway catalog is both priced at zero
 * and able to read a photograph. Until one is, this stays null and photos are dropped.
 */
export const FREE_VISION_MODEL: string | null = null;

const LANGUAGE: Record<CountryCode, string> = {
  mk: "Macedonian",
  bg: "Bulgarian",
  "sr-rs": "Serbian, using Latin script",
  "sq-al": "Albanian",
};

const ALLOWED_KEYS = new Set(["title", "description"]);

const FABRIC =
  /\b(wool|silk|cotton|linen|leather|polyester|cashmere|denim|viscose|velvet|vuna|svila|pamuk|lan|koža|pambuk|mëndafsh|lesh|lëkurë)\b|волна|свила|памук|кожа|деним|вълна|коприна|памук/gi;
const AUTHENTICITY = /\b(authentic|genuine|replica|original)\b|автентич|оригинал|подлин|autentik|origjinal/gi;
const AGE = /\b(1[89]\d{2}|20\d{2})\b|\b(vintage|antique|century)\b|винтиџ|антик|shekull|век/gi;
const CONDITION = /\b(mint|like new|excellent condition|poor condition|brand new)\b|состојба|състояние|\bstanje\b|gjendje/gi;
const GUARDS = [FABRIC, AUTHENTICITY, AGE, CONDITION];

export function aiAvailability(env: AiEnv): AiAvailability {
  const flag = env.AI_DRAFT?.trim().toLowerCase();
  if (flag === "off" || flag === "disabled") return { available: false, reason: "disabled" };
  const key = env.AI_GATEWAY_API_KEY?.trim();
  if (flag !== "on" || !key) return { available: false, reason: "unconfigured" };
  return { available: true, vision: FREE_VISION_MODEL !== null };
}

/** The form asks this before it may send a draft request. */
export function draftRequestAllowed(availability: AiAvailability): boolean {
  return availability.available;
}

/** Photographs stay out of the prompt unless a free vision model is configured. */
export function photosForWriting(photos: readonly DraftPhoto[]): DraftPhoto[] {
  if (!FREE_VISION_MODEL) return [];
  return photos.filter((photo) => photo.status === "ready" && photo.bytes.byteLength > 0);
}

export function clipFacts(facts: WritingFacts): WritingFacts {
  return {
    locale: facts.locale,
    title: facts.title.slice(0, 80),
    story: facts.story.slice(0, 600),
    category: facts.category.slice(0, 80),
    size: facts.size.slice(0, 12),
    brand: facts.brand.slice(0, 40),
    condition: facts.condition.slice(0, 80),
    city: facts.city.slice(0, 80),
  };
}

export function writingPrompt(facts: WritingFacts): string {
  const ready = clipFacts(facts);
  return [
    `Write a secondhand clothing listing in ${LANGUAGE[ready.locale]} only.`,
    "Use only the facts below. If a fact is blank, leave it out.",
    "Do not invent a brand, a fabric, an age, a price, a measurement, or a flaw.",
    "No phone numbers, email addresses, or links.",
    "Title at most 80 characters. Description at most 600 characters.",
    `Title so far: ${ready.title}`,
    `Category: ${ready.category}`,
    `Size: ${ready.size}`,
    `Brand: ${ready.brand}`,
    `Condition: ${ready.condition}`,
    `City: ${ready.city}`,
    `Notes: ${ready.story}`,
  ].join("\n");
}

function factsBlob(facts: WritingFacts): string {
  const ready = clipFacts(facts);
  return [ready.title, ready.story, ready.category, ready.size, ready.brand, ready.condition, ready.city].join("\n");
}

function invented(text: string, known: string): boolean {
  const haystack = known.toLowerCase();
  for (const pattern of GUARDS) {
    const flags = pattern.flags.includes("g") ? pattern.flags : `${pattern.flags}g`;
    const found = text.match(new RegExp(pattern.source, flags)) ?? [];
    for (const word of found) {
      if (!haystack.includes(word.toLowerCase())) return true;
    }
  }
  return false;
}

function acceptable(text: string, known: string): boolean {
  if (/[<>]/.test(text) || /javascript:/i.test(text) || text.includes("@") || /https?:/i.test(text)) return false;
  const allowed = new Set(known.match(/\d+/g) ?? []);
  const numbers = text.match(/\d+/g) ?? [];
  if (numbers.some((value) => !allowed.has(value))) return false;
  if (invented(text, known)) return false;
  return true;
}

export function interpretWriting(
  raw: unknown,
  facts: WritingFacts,
): { ok: true; suggestion: WritingSuggestion } | { ok: false; code: "ai-invalid" } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { ok: false, code: "ai-invalid" };
  const record = raw as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (!ALLOWED_KEYS.has(key)) return { ok: false, code: "ai-invalid" };
  }
  if (typeof record.title !== "string" || typeof record.description !== "string") {
    return { ok: false, code: "ai-invalid" };
  }
  const title = record.title.trim().slice(0, 80);
  const description = record.description.trim().slice(0, 600);
  if (!title || !description) return { ok: false, code: "ai-invalid" };
  const known = factsBlob(facts);
  if (!acceptable(title, known) || !acceptable(description, known)) return { ok: false, code: "ai-invalid" };
  return { ok: true, suggestion: { title, description } };
}

export class DraftModelError extends Error {
  constructor(readonly code: "ai-timeout" | "ai-unavailable" | "ai-rate-limited" | "ai-no-credit" | "ai-invalid") {
    super(code);
  }
}

/**
 * Returns a title and a story. It does not write the listing.
 * The runner is not called when the feature is off.
 * Photos passed in are ignored unless a free vision model is configured.
 */
export async function requestWritingHelp(input: {
  env: AiEnv;
  sellerId: string | null;
  facts: WritingFacts;
  photos?: DraftPhoto[];
  run?: (facts: WritingFacts, photos: DraftPhoto[]) => Promise<unknown>;
}): Promise<WritingDraftResult> {
  const availability = aiAvailability(input.env);
  if (!draftRequestAllowed(availability)) {
    return { ok: false, error: { code: "ai-off" } };
  }
  if (!input.sellerId) return { ok: false, error: { code: "unauthenticated" } };
  if (!LANGUAGE[input.facts.locale]) return { ok: false, error: { code: "ai-invalid" } };
  const facts = clipFacts(input.facts);
  const photos = photosForWriting(input.photos ?? []);
  if (!input.run) return { ok: false, error: { code: "ai-unavailable" } };
  let raw: unknown;
  try {
    raw = await input.run(facts, photos);
  } catch (error) {
    if (error instanceof DraftModelError) return { ok: false, error: { code: error.code } };
    if (error instanceof SyntaxError) return { ok: false, error: { code: "ai-invalid" } };
    return { ok: false, error: { code: "ai-unavailable" } };
  }
  const interpreted = interpretWriting(raw, facts);
  if (!interpreted.ok) return { ok: false, error: { code: "ai-invalid" } };
  return { ok: true, suggestion: interpreted.suggestion };
}

/** Puts the suggestion into the title and the story. Empty pieces are left as she wrote them. */
export function applyWriting(
  current: { title: string; story: string },
  suggestion: WritingSuggestion,
): { title: string; story: string } {
  return {
    title: suggestion.title.trim() || current.title,
    story: suggestion.description.trim() || current.story,
  };
}
