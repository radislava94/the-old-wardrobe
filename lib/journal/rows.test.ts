import { describe, expect, it } from "vitest";
import { validateTopic } from "./edit";
import { allPosts } from "./posts";
import { blogRowsFromPosts } from "./rows";

describe("blog rows", () => {
  it("keeps every file article, including the six local-search topics", () => {
    const posts = allPosts();
    const rows = blogRowsFromPosts(posts, "2026-11-28T00:00:00.000Z");
    expect(rows).toHaveLength(posts.length);
    expect(rows.length).toBeGreaterThanOrEqual(24);
    const topics = new Set(rows.map((row) => row.topic));
    for (const topic of [
      "keep-looking-new",
      "photograph-clothes",
      "price-secondhand",
      "cash-on-delivery",
      "wool-knit-care",
      "budget-wardrobe",
    ]) {
      expect(topics.has(topic)).toBe(true);
    }
    for (const row of rows) {
      expect(row.slug).toBe(posts.find((post) => post.country === row.country && post.topic === row.topic)?.slug);
      expect(row.body.length).toBeGreaterThan(400);
      expect(row.visible).toBe(true);
      expect(JSON.parse(row.categories).length).toBeGreaterThan(0);
    }
  });

  it("asks for a title before a locale can be saved", () => {
    const result = validateTopic({
      topic: "new-note",
      coverUrl: "",
      locales: [
        {
          country: "mk",
          title: "",
          slug: "new-note",
          description: "Опис",
          excerpt: "",
          body: "",
          published: "2026-11-28",
          categories: [],
          cities: [],
          visible: false,
        },
      ],
    });
    expect(result).toEqual({ ok: false, error: "fields" });
  });
});
