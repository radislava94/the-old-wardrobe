"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { deleteBlogTopic, saveBlogTopic } from "@/lib/admin/blog-actions";
import type { AdminCopy, AdminLang } from "@/lib/admin/copy";
import { countries, countryCodes, type CountryCode } from "@/lib/countries";
import type { LocaleDraft } from "@/lib/journal/edit";
import type { CategoryKey } from "@/lib/types";
import { MarkdownView } from "./markdown-view";

export function BlogEditor({
  lang,
  copy,
  topic,
  coverUrl,
  blobReady,
  locales,
  exists,
  categoryLabels,
}: {
  lang: AdminLang;
  copy: AdminCopy;
  topic: string;
  coverUrl: string;
  blobReady: boolean;
  locales: Record<CountryCode, LocaleDraft>;
  exists: boolean;
  categoryLabels: { key: CategoryKey; label: string }[];
}) {
  const router = useRouter();
  const [tab, setTab] = useState<CountryCode>("mk");
  const [drafts, setDrafts] = useState(locales);
  const [cover, setCover] = useState(coverUrl);
  const [note, setNote] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const current = drafts[tab];

  function patch(partial: Partial<LocaleDraft>) {
    setDrafts((prev) => ({ ...prev, [tab]: { ...prev[tab], ...partial } }));
  }

  function wrap(before: string, after: string) {
    const field = bodyRef.current;
    const value = current.body;
    if (!field) {
      patch({ body: `${value}${before}${after}` });
      return;
    }
    const start = field.selectionStart;
    const end = field.selectionEnd;
    const selected = value.slice(start, end) || "…";
    patch({ body: `${value.slice(0, start)}${before}${selected}${after}${value.slice(end)}` });
  }

  async function onCover(file: File | undefined) {
    if (!file) return;
    const body = new FormData();
    body.set("file", file);
    const response = await fetch("/api/admin/cover", { method: "POST", body });
    const payload = (await response.json().catch(() => null)) as { url?: string } | null;
    if (!response.ok || !payload?.url) {
      setNote(copy.blog.coverFail);
      return;
    }
    setCover(payload.url);
    setNote(null);
  }

  return (
    <div className="admin-editor">
      <p className="admin-back">
        <Link href="/admin/blog">{copy.blog.back}</Link>
      </p>
      <h1>{current.title || topic}</h1>
      <label className="admin-cover">
        <span>{copy.blog.cover}</span>
        {cover ? <Image src={cover} alt="" width={800} height={420} /> : <p>{copy.blog.coverNone}</p>}
        {blobReady ? (
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(event) => void onCover(event.target.files?.[0])}
          />
        ) : (
          <p className="hint">{copy.blog.coverOff}</p>
        )}
        <small>{copy.blog.coverHint}</small>
      </label>
      <div className="admin-tabs" role="tablist">
        {countryCodes.map((country) => (
          <button
            key={country}
            type="button"
            role="tab"
            aria-selected={tab === country}
            onClick={() => setTab(country)}
          >
            {countries[country].languageName}
            {drafts[country].visible ? "" : " ·"}
          </button>
        ))}
      </div>
      <div className="admin-fields" role="tabpanel">
        <label>
          <span>{copy.blog.titleField}</span>
          <input value={current.title} onChange={(event) => patch({ title: event.target.value })} />
        </label>
        <label>
          <span>{copy.blog.slug}</span>
          <input value={current.slug} onChange={(event) => patch({ slug: event.target.value })} />
        </label>
        <label>
          <span>{copy.blog.meta}</span>
          <textarea rows={3} value={current.description} onChange={(event) => patch({ description: event.target.value })} />
        </label>
        <label>
          <span>{copy.blog.excerpt}</span>
          <textarea rows={3} value={current.excerpt} onChange={(event) => patch({ excerpt: event.target.value })} />
        </label>
        <label>
          <span>{copy.blog.publishedOn}</span>
          <input type="date" value={current.published} onChange={(event) => patch({ published: event.target.value })} />
        </label>
        <fieldset>
          <legend>{copy.blog.categories}</legend>
          {categoryLabels.map((item) => (
            <label key={item.key} className="check">
              <input
                type="checkbox"
                checked={current.categories.includes(item.key)}
                onChange={(event) => {
                  const next = event.target.checked
                    ? [...current.categories, item.key]
                    : current.categories.filter((key) => key !== item.key);
                  patch({ categories: next });
                }}
              />
              {item.label}
            </label>
          ))}
        </fieldset>
        <fieldset>
          <legend>{copy.blog.cities}</legend>
          {countries[tab].cities.map((city) => (
            <label key={city} className="check">
              <input
                type="checkbox"
                checked={current.cities.includes(city)}
                onChange={(event) => {
                  const next = event.target.checked
                    ? [...current.cities, city]
                    : current.cities.filter((item) => item !== city);
                  patch({ cities: next });
                }}
              />
              {city}
            </label>
          ))}
        </fieldset>
        <label className="check publish">
          <input
            type="checkbox"
            checked={current.visible}
            onChange={(event) => patch({ visible: event.target.checked })}
          />
          {copy.blog.published}
        </label>
        <div className="admin-write">
          <div>
            <span>{copy.blog.body}</span>
            <div className="admin-tools">
              <button type="button" onClick={() => wrap("## ", "")}>
                {copy.blog.heading}
              </button>
              <button type="button" onClick={() => wrap("**", "**")}>
                {copy.blog.bold}
              </button>
              <button type="button" onClick={() => wrap("[", "](/)")}>
                {copy.blog.link}
              </button>
              <button type="button" onClick={() => wrap("- ", "")}>
                {copy.blog.list}
              </button>
            </div>
            <textarea ref={bodyRef} rows={18} value={current.body} onChange={(event) => patch({ body: event.target.value })} />
          </div>
          <div>
            <span>{copy.blog.preview}</span>
            <MarkdownView source={current.body} />
          </div>
        </div>
      </div>
      {current.slug && current.visible ? (
        <p>
          <Link href={`/${tab}/blog/${current.slug}`}>{copy.blog.open}</Link>
        </p>
      ) : null}
      {note ? <p className="form-error">{note}</p> : null}
      <div className="admin-actions">
        <button
          type="button"
          className="btn btn-primary"
          disabled={pending}
          onClick={() => {
            setNote(null);
            startTransition(async () => {
              const result = await saveBlogTopic({
                lang,
                topic,
                coverUrl: cover,
                locales: countryCodes.map((country) => drafts[country]),
              });
              setNote(result.ok ? copy.blog.saved : result.error);
              if (result.ok) router.refresh();
            });
          }}
        >
          {copy.blog.save}
        </button>
        {exists ? (
          <button type="button" className="btn btn-ghost" onClick={() => dialogRef.current?.showModal()}>
            {copy.blog.delete}
          </button>
        ) : null}
      </div>
      <dialog ref={dialogRef} className="admin-dialog">
        <h2>{copy.blog.deleteTitle}</h2>
        <p>{copy.blog.deleteBody}</p>
        <div className="admin-actions">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              startTransition(async () => {
                await deleteBlogTopic(topic);
                router.push("/admin/blog");
                router.refresh();
              });
            }}
          >
            {copy.blog.delete}
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => dialogRef.current?.close()}>
            {copy.blog.cancel}
          </button>
        </div>
      </dialog>
    </div>
  );
}
