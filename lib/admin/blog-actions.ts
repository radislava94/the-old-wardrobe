"use server";

import { and, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { isCountry, type CountryCode } from "../countries";
import { getDb } from "../db/client";
import { blogPosts } from "../db/schema";
import { validateTopic, type TopicDraft } from "../journal/edit";
import { revalidateJournal } from "../journal/revalidate";
import { blogRowId } from "../journal/rows";
import { seedBlogFromFiles } from "../journal/seed";
import { requireAdmin } from "./access";
import { adminCopy, type AdminLang } from "./copy";

export async function saveBlogTopic(draft: TopicDraft & { lang: AdminLang }) {
  await requireAdmin();
  const copy = adminCopy(draft.lang);
  const parsed = validateTopic(draft);
  if (!parsed.ok) {
    const message = copy.blog.errors[parsed.error] ?? copy.blog.errors.fields;
    return { ok: false as const, error: message };
  }
  const db = getDb();
  const existing = await db.select().from(blogPosts).where(eq(blogPosts.topic, parsed.value.topic));
  for (const locale of parsed.value.locales) {
    const clash = await db
      .select({ topic: blogPosts.topic })
      .from(blogPosts)
      .where(and(eq(blogPosts.country, locale.country), eq(blogPosts.slug, locale.slug)))
      .limit(1);
    if (clash[0] && clash[0].topic !== parsed.value.topic) {
      return { ok: false as const, error: copy.blog.errors.slugTaken };
    }
  }
  const now = new Date().toISOString();
  const keep = new Set(parsed.value.locales.map((locale) => locale.country));
  for (const row of existing) {
    if (!keep.has(row.country as CountryCode)) {
      await db.delete(blogPosts).where(eq(blogPosts.id, row.id));
    }
  }
  for (const locale of parsed.value.locales) {
    const current = existing.find((row) => row.country === locale.country);
    const values = {
      topic: parsed.value.topic,
      country: locale.country,
      slug: locale.slug,
      title: locale.title,
      description: locale.description,
      excerpt: locale.excerpt,
      body: locale.body,
      published: locale.published,
      categories: JSON.stringify(locale.categories),
      cities: JSON.stringify(locale.cities),
      coverUrl: parsed.value.coverUrl,
      visible: locale.visible,
      updatedAt: now,
    };
    if (current) {
      await db.update(blogPosts).set(values).where(eq(blogPosts.id, current.id));
    } else {
      await db.insert(blogPosts).values({ ...values, id: blogRowId(locale.country, locale.slug) });
    }
  }
  const paths = [
    ...existing.flatMap((row) => (isCountry(row.country) ? [{ country: row.country, slug: row.slug }] : [])),
    ...parsed.value.locales.map((locale) => ({ country: locale.country, slug: locale.slug })),
  ];
  revalidateJournal(paths);
  return { ok: true as const };
}

export async function deleteBlogTopic(topic: string) {
  await requireAdmin();
  const db = getDb();
  const rows = await db.select().from(blogPosts).where(eq(blogPosts.topic, topic));
  await db.delete(blogPosts).where(eq(blogPosts.topic, topic));
  revalidateJournal(rows.flatMap((row) => (isCountry(row.country) ? [{ country: row.country, slug: row.slug }] : [])));
}

export async function importBlogFiles() {
  await requireAdmin();
  const result = await seedBlogFromFiles(getDb());
  revalidateJournal([]);
  redirect(`/admin/blog?imported=${result}`);
}

export async function openBlogTopic(formData: FormData) {
  await requireAdmin();
  const topic = String(formData.get("topic") ?? "").trim();
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(topic)) redirect("/admin/blog?error=topic");
  redirect(`/admin/blog/${topic}`);
}
