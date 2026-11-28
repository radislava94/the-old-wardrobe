"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { HeartIcon } from "./heart-icon";

export function SavedLink({
  href,
  countTemplate,
}: {
  href: string;
  countTemplate: string;
}) {
  const [count, setCount] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/saved-count", { signal: controller.signal })
      .then((response) => (response.ok ? response.json() : { count: 0 }))
      .then((body: { count?: unknown }) => {
        const next = Number(body.count);
        setCount(Number.isFinite(next) && next > 0 ? next : 0);
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setCount(0);
      });
    return () => controller.abort();
  }, []);

  const shown = count > 99 ? "99+" : String(count);
  return (
    <Link className="icon-link" href={href} aria-label={countTemplate.replaceAll("{count}", shown)}>
      <HeartIcon filled={count > 0} size={24} tone={count > 0 ? "rose" : "ink"} />
      {count > 0 ? (
        <span className="icon-count" aria-hidden="true">
          {shown}
        </span>
      ) : null}
    </Link>
  );
}
