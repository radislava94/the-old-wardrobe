import type { JournalPost } from "./posts";

export function blogRowId(country: string, slug: string): string {
  const id = `blog_${country}_${slug}`;
  return id.length <= 160 ? id : id.slice(0, 160);
}

export function blogRowsFromPosts(posts: readonly JournalPost[], updatedAt: string) {
  return posts.map((post) => ({
    id: blogRowId(post.country, post.slug),
    topic: post.topic,
    country: post.country,
    slug: post.slug,
    title: post.title,
    description: post.description,
    excerpt: post.excerpt || post.description,
    body: post.body,
    published: post.published,
    categories: JSON.stringify(post.categories),
    cities: JSON.stringify(post.cities),
    coverUrl: post.coverUrl,
    visible: post.visible,
    updatedAt,
  }));
}
