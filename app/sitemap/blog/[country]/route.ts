import { isCountry } from "@/lib/countries";
import { countryCodes } from "@/lib/countries";
import { loadJournalPosts } from "@/lib/journal/load";
import { blogSitemapXml } from "@/lib/journal/sitemap";

export function generateStaticParams() {
  return countryCodes.map((country) => ({ country }));
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ country: string }> },
) {
  const { country } = await context.params;
  if (!isCountry(country)) {
    return new Response("Not Found", { status: 404 });
  }
  const posts = await loadJournalPosts();
  return new Response(blogSitemapXml(country, posts), {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=0, must-revalidate",
    },
  });
}
