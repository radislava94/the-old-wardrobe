import { notFound } from "next/navigation";
import { BlogEditor } from "@/components/admin/blog-editor";
import { categoryKeys } from "@/lib/categories";
import { adminText } from "@/lib/admin/lang";
import { loadBlogTopic } from "@/lib/admin/read";
import { getDictionary } from "@/lib/i18n";

const topicPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export default async function AdminBlogEditorPage({ params }: { params: Promise<{ topic: string }> }) {
  const { topic } = await params;
  if (!topicPattern.test(topic)) notFound();
  const loaded = await loadBlogTopic(topic);
  if (!loaded) notFound();
  const { lang, copy } = await adminText();
  const labels = getDictionary("mk").categories;
  return (
    <BlogEditor
      lang={lang}
      copy={copy}
      topic={topic}
      coverUrl={loaded.coverUrl}
      blobReady={Boolean(process.env.BLOB_READ_WRITE_TOKEN?.trim())}
      locales={loaded.locales}
      exists={loaded.exists}
      categoryLabels={categoryKeys.map((key) => ({ key, label: labels[key] }))}
    />
  );
}
