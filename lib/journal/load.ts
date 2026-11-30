import { cache } from "react";
import { categoryKeys } from "../categories";
import { isCountry, type CountryCode } from "../countries";
import { getDb } from "../db/client";
import { blogPosts, blogSeed } from "../db/schema";
import type { CategoryKey } from "../types";
import { allPosts, type JournalPost } from "./posts";

function fromRow(row: typeof blogPosts.$inferSelect): JournalPost | null {
  if (!isCountry(row.country)) return null;
  let categories: CategoryKey[] = [];
  let cities: string[] = [];
  try {
    const parsedCategories = JSON.parse(row.categories) as unknown;
    const parsedCities = JSON.parse(row.cities) as unknown;
    if (!Array.isArray(parsedCategories) || !Array.isArray(parsedCities)) return null;
    categories = parsedCategories.filter((item): item is CategoryKey =>
      categoryKeys.includes(item as CategoryKey),
    );
    cities = parsedCities.filter((item): item is string => typeof item === "string" && item.length > 0);
  } catch {
    return null;
  }
  return {
    country: row.country,
    slug: row.slug,
    title: row.title,
    description: row.description,
    excerpt: row.excerpt,
    published: row.published,
    topic: row.topic,
    categories,
    cities,
    body: row.body,
    coverUrl: row.coverUrl,
    visible: row.visible,
  };
}

/**
 * Published articles. Files are used when Postgres is unset, the blog
 * tables are missing, or the file seed has not run yet.
 * A seeded database is the source even when every article is hidden.
 */
export const loadJournalPosts = cache(async function loadJournalPosts(
  includeHidden = false,
): Promise<JournalPost[]> {
  const files = allPosts().filter((post) => includeHidden || post.visible);
  if (!process.env.DATABASE_URL?.trim()) return files;
  try {
    const db = getDb();
    const mark = await db.select({ id: blogSeed.id }).from(blogSeed).limit(1);
    const rows = await db.select().from(blogPosts);
    if (mark.length === 0 && rows.length === 0) return files;
    const posts = rows.flatMap((row) => {
      const post = fromRow(row);
      return post ? [post] : [];
    });
    return includeHidden ? posts : posts.filter((post) => post.visible);
  } catch {
    console.error("blog: database read failed, using the files on disk");
    return files;
  }
});

export async function loadPost(country: CountryCode, slug: string): Promise<JournalPost | null> {
  const posts = await loadJournalPosts();
  return posts.find((post) => post.country === country && post.slug === slug) ?? null;
}

export async function loadBlogTwinMap(): Promise<Record<string, Partial<Record<CountryCode, string>>>> {
  const posts = await loadJournalPosts();
  const map: Record<string, Partial<Record<CountryCode, string>>> = {};
  for (const post of posts) {
    const row: Partial<Record<CountryCode, string>> = {};
    for (const twin of posts) {
      if (twin.topic === post.topic && twin.country !== post.country) row[twin.country] = twin.slug;
    }
    map[`${post.country}:${post.slug}`] = row;
  }
  return map;
}
