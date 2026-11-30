import Link from "next/link";
import { importBlogFiles, openBlogTopic } from "@/lib/admin/blog-actions";
import { adminText } from "@/lib/admin/lang";
import { listBlogTopics } from "@/lib/admin/read";
import { countries } from "@/lib/countries";

export default async function AdminBlogPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; imported?: string }>;
}) {
  const { copy } = await adminText();
  const query = await searchParams;
  const listed = await listBlogTopics();
  return (
    <section className="admin-page">
      <h1>{copy.blog.title}</h1>
      <p className="lead">{copy.blog.lead}</p>
      {query.error === "topic" ? <p className="form-error">{copy.blog.errors.topic}</p> : null}
      {query.imported === "seeded" ? <p className="hint">{copy.blog.imported}</p> : null}
      {query.imported === "skipped" ? <p className="hint">{copy.blog.importSkipped}</p> : null}
      <form className="admin-new" action={openBlogTopic}>
        <label>
          <span>{copy.blog.topic}</span>
          <input name="topic" required pattern="[a-z0-9]+(-[a-z0-9]+)*" placeholder="wool-care" />
          <small>{copy.blog.topicHint}</small>
        </label>
        <button type="submit" className="btn btn-primary">
          {copy.blog.new}
        </button>
      </form>
      {listed === null ? <p className="admin-note">{copy.home.failed}</p> : null}
      {listed && listed.topics.length === 0 ? (
        <div className="admin-note">
          <p>{copy.blog.empty}</p>
          {!listed.seeded ? (
            <form action={importBlogFiles}>
              <button type="submit" className="btn btn-ghost">
                {copy.blog.import}
              </button>
            </form>
          ) : null}
        </div>
      ) : null}
      {listed && listed.topics.length > 0 ? (
        <ul className="admin-list">
          {listed.topics.map((topic) => (
            <li key={topic.topic}>
              <div>
                <h2>
                  <Link href={`/admin/blog/${topic.topic}`}>{topic.title}</Link>
                </h2>
                <p>{topic.visible ? copy.blog.visible : copy.blog.hidden}</p>
                <ul className="admin-pills">
                  {topic.locales.map((locale) => (
                    <li key={locale.country}>
                      {countries[locale.country].short}
                      {locale.visible ? "" : " ·"}
                    </li>
                  ))}
                </ul>
              </div>
              <Link className="btn btn-ghost" href={`/admin/blog/${topic.topic}`}>
                {copy.blog.edit}
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
