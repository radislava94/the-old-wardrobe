import { isCountry, type CountryCode } from "../countries";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type HelpDraft = {
  country: string;
  name: string;
  email: string;
  link: string;
  message: string;
  website: string;
};

export type HelpValue = {
  country: CountryCode;
  name: string;
  email: string;
  link: string | null;
  message: string;
};

export function helpRateLimited(recentCount: number, limit = 3): boolean {
  return recentCount >= limit;
}

export function safeHelpLink(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//") && !trimmed.includes("\\") && trimmed.length <= 300) {
    return trimmed;
  }
  try {
    const url = new URL(trimmed);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    if (url.toString().length > 300) return null;
    return url.toString();
  } catch {
    return null;
  }
}

export function parseHelpDraft(
  draft: HelpDraft,
): { ok: true; value: HelpValue } | { ok: false; code: "spam" | "fields" | "email" | "message" | "link" } {
  if (draft.website.trim()) return { ok: false, code: "spam" };
  if (!isCountry(draft.country)) return { ok: false, code: "fields" };
  const name = draft.name.trim();
  const email = draft.email.trim().toLowerCase();
  const message = draft.message.trim();
  if (name.length < 1 || name.length > 80) return { ok: false, code: "fields" };
  if (!emailPattern.test(email) || email.length > 200) return { ok: false, code: "email" };
  if (message.length < 10 || message.length > 4000) return { ok: false, code: "message" };
  const linkRaw = draft.link.trim();
  if (linkRaw && !safeHelpLink(linkRaw)) return { ok: false, code: "link" };
  return {
    ok: true,
    value: {
      country: draft.country,
      name,
      email,
      link: linkRaw ? safeHelpLink(linkRaw) : null,
      message,
    },
  };
}
