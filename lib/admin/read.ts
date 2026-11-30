import { desc, eq, ilike, or } from "drizzle-orm";
import { categoryKeys } from "../categories";
import { countries, countryCodes, isCountry, type CountryCode } from "../countries";
import { getDb } from "../db/client";
import {
  blogPosts,
  blogSeed,
  helpReplies,
  helpTickets,
  listingReports,
  listings,
  profiles,
  user,
} from "../db/schema";
import type { LocaleDraft } from "../journal/edit";
import type { CategoryKey } from "../types";
import { requireAdmin } from "./access";

export type BlogTopicSummary = {
  topic: string;
  title: string;
  visible: boolean;
  locales: { country: CountryCode; slug: string; visible: boolean }[];
};

function parseList(value: string, kind: "category" | "city"): string[] {
  try {
    const parsed = JSON.parse(value) as unknown;
    if (!Array.isArray(parsed)) return [];
    if (kind === "category") {
      return parsed.filter((item): item is string => categoryKeys.includes(item as CategoryKey));
    }
    return parsed.filter((item): item is string => typeof item === "string");
  } catch {
    return [];
  }
}

export function emptyLocale(country: CountryCode, published: string): LocaleDraft {
  return {
    country,
    title: "",
    slug: "",
    description: "",
    excerpt: "",
    body: "",
    published,
    categories: [],
    cities: [],
    visible: false,
  };
}

export async function listBlogTopics(): Promise<{ topics: BlogTopicSummary[]; seeded: boolean } | null> {
  await requireAdmin();
  try {
    const db = getDb();
    const rows = await db.select().from(blogPosts).orderBy(desc(blogPosts.updatedAt));
    const mark = await db.select({ id: blogSeed.id }).from(blogSeed).limit(1);
    const grouped = new Map<string, BlogTopicSummary>();
    for (const row of rows) {
      if (!isCountry(row.country)) continue;
      const current = grouped.get(row.topic) ?? {
        topic: row.topic,
        title: row.title,
        visible: false,
        locales: [],
      };
      if (row.country === "mk") current.title = row.title;
      current.visible = current.visible || row.visible;
      current.locales.push({ country: row.country, slug: row.slug, visible: row.visible });
      grouped.set(row.topic, current);
    }
    return { topics: [...grouped.values()], seeded: mark.length > 0 };
  } catch {
    return null;
  }
}

export async function loadBlogTopic(topic: string): Promise<{
  coverUrl: string;
  locales: Record<CountryCode, LocaleDraft>;
  exists: boolean;
} | null> {
  await requireAdmin();
  const today = new Date().toISOString().slice(0, 10);
  const locales = Object.fromEntries(countryCodes.map((country) => [country, emptyLocale(country, today)])) as Record<
    CountryCode,
    LocaleDraft
  >;
  try {
    const rows = await getDb().select().from(blogPosts).where(eq(blogPosts.topic, topic));
    let coverUrl = "";
    for (const row of rows) {
      if (!isCountry(row.country)) continue;
      coverUrl = row.coverUrl ?? coverUrl;
      locales[row.country] = {
        country: row.country,
        title: row.title,
        slug: row.slug,
        description: row.description,
        excerpt: row.excerpt,
        body: row.body,
        published: row.published,
        categories: parseList(row.categories, "category"),
        cities: parseList(row.cities, "city"),
        visible: row.visible,
      };
    }
    return { coverUrl, locales, exists: rows.length > 0 };
  } catch {
    return null;
  }
}

export async function listTickets(status: string | undefined) {
  await requireAdmin();
  const where =
    status === "open" || status === "answered" || status === "closed" ? eq(helpTickets.status, status) : undefined;
  return getDb().select().from(helpTickets).where(where).orderBy(desc(helpTickets.createdAt)).limit(100);
}

export async function loadTicket(id: string) {
  await requireAdmin();
  const db = getDb();
  const rows = await db.select().from(helpTickets).where(eq(helpTickets.id, id)).limit(1);
  const ticket = rows[0];
  if (!ticket) return null;
  const replies = await db.select().from(helpReplies).where(eq(helpReplies.ticketId, id)).orderBy(helpReplies.createdAt);
  return { ticket, replies };
}

export async function listReports() {
  await requireAdmin();
  return getDb()
    .select({
      id: listingReports.id,
      reason: listingReports.reason,
      note: listingReports.note,
      createdAt: listingReports.createdAt,
      status: listingReports.status,
      listingId: listings.id,
      title: listings.title,
      slug: listings.slug,
      country: listings.country,
      moderation: listings.moderation,
      reporter: profiles.name,
    })
    .from(listingReports)
    .innerJoin(listings, eq(listings.id, listingReports.listingId))
    .innerJoin(profiles, eq(profiles.id, listingReports.reporterId))
    .orderBy(desc(listingReports.createdAt))
    .limit(100);
}

export async function listPeople(query: string) {
  await requireAdmin();
  const needle = query.trim().replace(/[%_]/g, "");
  const pattern = `%${needle}%`;
  const filter = needle
    ? or(ilike(profiles.name, pattern), ilike(profiles.handle, pattern), ilike(user.email, pattern))
    : undefined;
  return getDb()
    .select({
      id: profiles.id,
      name: profiles.name,
      handle: profiles.handle,
      country: profiles.country,
      city: profiles.city,
      blocked: profiles.blocked,
      email: user.email,
    })
    .from(profiles)
    .leftJoin(user, eq(user.id, profiles.authUserId))
    .where(filter)
    .orderBy(profiles.name)
    .limit(80);
}

export function countryLabel(country: string): string {
  return isCountry(country) ? countries[country].nativeName : country;
}
