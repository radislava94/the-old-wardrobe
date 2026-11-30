import { describe, expect, it } from "vitest";
import { countries, countryCodes } from "../countries";
import { categoryPath, sellPath } from "../paths";
import { equivalents } from "./posts";
import { blogSitemapXml } from "./sitemap";

const topics = [
  "keep-looking-new",
  "photograph-clothes",
  "price-secondhand",
  "cash-on-delivery",
  "wool-knit-care",
  "budget-wardrobe",
] as const;

describe("local-search journal posts", () => {
  it("publishes each topic in all four languages with a sell link and a category link", () => {
    for (const topic of topics) {
      const twins = equivalents(topic);
      expect(twins.map((post) => post.country).sort()).toEqual([...countryCodes].sort());
      const slugs = new Set(twins.map((post) => post.slug));
      expect(slugs.size).toBe(4);
      for (const post of twins) {
        expect(post.title.length).toBeGreaterThan(12);
        expect(post.description.length).toBeGreaterThan(40);
        expect(post.body).toContain(sellPath(post.country));
        expect(
          post.categories.some((key) => post.body.includes(categoryPath(post.country, key))),
        ).toBe(true);
      }
    }
  });

  it("lists each article in the country sitemap with hreflang alternates", () => {
    for (const code of countryCodes) {
      const xml = blogSitemapXml(code);
      for (const topic of topics) {
        const twins = equivalents(topic);
        const post = twins.find((item) => item.country === code);
        expect(post).toBeDefined();
        expect(xml).toContain(`/blog/${post?.slug}`);
        expect(xml).toContain('hreflang="x-default"');
        for (const twin of twins) {
          expect(xml).toContain(`hreflang="${countries[twin.country].hreflang}"`);
          expect(xml).toContain(`/blog/${twin.slug}`);
        }
      }
    }
  });
});
