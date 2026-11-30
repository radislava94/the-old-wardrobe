import { categoryKeys } from "../categories";
import { countries, isCountry, type CountryCode } from "../countries";
import type { CategoryKey } from "../types";

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const datePattern = /^\d{4}-\d{2}-\d{2}$/;

export type LocaleDraft = {
  country: string;
  title: string;
  slug: string;
  description: string;
  excerpt: string;
  body: string;
  published: string;
  categories: string[];
  cities: string[];
  visible: boolean;
};

export type TopicDraft = {
  topic: string;
  coverUrl: string;
  locales: LocaleDraft[];
};

export type PreparedLocale = {
  country: CountryCode;
  title: string;
  slug: string;
  description: string;
  excerpt: string;
  body: string;
  published: string;
  categories: CategoryKey[];
  cities: string[];
  visible: boolean;
};

export type PreparedTopic = {
  topic: string;
  coverUrl: string | null;
  locales: PreparedLocale[];
};

export function safeCoverUrl(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return null;
  }
  if (url.protocol !== "https:") return null;
  if (!url.hostname.endsWith(".public.blob.vercel-storage.com")) return null;
  return url.toString();
}

function blank(locale: LocaleDraft): boolean {
  return (
    !locale.visible &&
    !locale.title.trim() &&
    !locale.slug.trim() &&
    !locale.description.trim() &&
    !locale.excerpt.trim() &&
    !locale.body.trim()
  );
}

export function validateTopic(
  draft: TopicDraft,
): { ok: true; value: PreparedTopic } | { ok: false; error: string } {
  const topic = draft.topic.trim();
  if (!slugPattern.test(topic)) return { ok: false, error: "topic" };
  const coverRaw = draft.coverUrl.trim();
  if (coverRaw && !safeCoverUrl(coverRaw)) return { ok: false, error: "cover" };
  const locales: PreparedLocale[] = [];
  for (const locale of draft.locales) {
    if (blank(locale)) continue;
    if (!isCountry(locale.country)) return { ok: false, error: "country" };
    const title = locale.title.trim();
    const slug = locale.slug.trim();
    const description = locale.description.trim();
    const excerpt = locale.excerpt.trim();
    const body = locale.body.trim();
    const published = locale.published.trim();
    if (!title || !slug || !description) return { ok: false, error: "fields" };
    if (!slugPattern.test(slug)) return { ok: false, error: "slug" };
    if (!datePattern.test(published)) return { ok: false, error: "date" };
    if (title.length > 180 || description.length > 320 || excerpt.length > 400) {
      return { ok: false, error: "fields" };
    }
    if (body.length > 40000) return { ok: false, error: "fields" };
    if (locale.visible && body.length < 40) return { ok: false, error: "body" };
    const categories: CategoryKey[] = [];
    for (const key of locale.categories) {
      if (!categoryKeys.includes(key as CategoryKey)) return { ok: false, error: "category" };
      if (!categories.includes(key as CategoryKey)) categories.push(key as CategoryKey);
    }
    const allowed = new Set(countries[locale.country].cities);
    const cities: string[] = [];
    for (const city of locale.cities) {
      if (!allowed.has(city)) return { ok: false, error: "city" };
      if (!cities.includes(city)) cities.push(city);
    }
    locales.push({
      country: locale.country,
      title,
      slug,
      description,
      excerpt: excerpt || description,
      body,
      published,
      categories,
      cities,
      visible: locale.visible,
    });
  }
  if (locales.length === 0) return { ok: false, error: "empty" };
  const seen = new Set<string>();
  for (const locale of locales) {
    if (seen.has(locale.country)) return { ok: false, error: "country" };
    seen.add(locale.country);
  }
  return { ok: true, value: { topic, coverUrl: coverRaw ? safeCoverUrl(coverRaw) : null, locales } };
}
