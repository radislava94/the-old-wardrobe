import type { Database } from "../db/client";
import { blogPosts, blogSeed } from "../db/schema";
import { allPosts } from "./posts";
import { blogRowsFromPosts } from "./rows";

/** Copies the file articles once. Later deploys leave owner edits and deletes alone. */
export async function seedBlogFromFiles(db: Database): Promise<"seeded" | "skipped"> {
  const existing = await db.select({ id: blogSeed.id }).from(blogSeed).limit(1);
  if (existing.length > 0) return "skipped";
  const rows = blogRowsFromPosts(allPosts(), new Date().toISOString());
  const size = 8;
  for (let index = 0; index < rows.length; index += size) {
    await db.insert(blogPosts).values(rows.slice(index, index + size)).onConflictDoNothing();
  }
  await db
    .insert(blogSeed)
    .values({ id: "files", seededAt: new Date().toISOString() })
    .onConflictDoNothing();
  return "seeded";
}
