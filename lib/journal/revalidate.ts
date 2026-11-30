import { revalidatePath } from "next/cache";
import { countryCodes, type CountryCode } from "../countries";

export function revalidateJournal(posts: { country: CountryCode; slug: string }[]): void {
  for (const country of countryCodes) {
    revalidatePath(`/${country}`, "layout");
    revalidatePath(`/${country}/blog`);
    revalidatePath(`/sitemap/blog/${country}`);
  }
  for (const post of posts) {
    revalidatePath(`/${post.country}/blog/${post.slug}`);
  }
}
