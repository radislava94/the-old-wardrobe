import type { ReactNode } from "react";

function safeHref(value: string): string | null {
  if (value.startsWith("/") && !value.startsWith("//")) return value;
  try {
    const url = new URL(value);
    if (url.protocol === "https:" || url.protocol === "http:") return url.toString();
  } catch {
    return null;
  }
  return null;
}

function inline(text: string, keyPrefix: string): ReactNode[] {
  const pattern = /(\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\([^)\s]+\))/g;
  const nodes: ReactNode[] = [];
  let last = 0;
  let index = 0;
  for (const match of text.matchAll(pattern)) {
    const found = match[0];
    const start = match.index ?? 0;
    if (start > last) nodes.push(text.slice(last, start));
    const key = `${keyPrefix}-${index}`;
    if (found.startsWith("**")) nodes.push(<strong key={key}>{found.slice(2, -2)}</strong>);
    else if (found.startsWith("*")) nodes.push(<em key={key}>{found.slice(1, -1)}</em>);
    else {
      const label = found.slice(1, found.indexOf("]"));
      const href = safeHref(found.slice(found.indexOf("(") + 1, -1));
      nodes.push(
        href ? (
          <a key={key} href={href}>
            {label}
          </a>
        ) : (
          <span key={key}>{label}</span>
        ),
      );
    }
    last = start + found.length;
    index += 1;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

/** A small live preview for the owner's markdown. Public pages use the same source. */
export function MarkdownView({ source }: { source: string }) {
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let index = 0;
  let key = 0;
  while (index < lines.length) {
    const line = lines[index] ?? "";
    if (!line.trim()) {
      index += 1;
      continue;
    }
    if (line.startsWith("### ")) {
      blocks.push(<h3 key={key}>{inline(line.slice(4), `h-${key}`)}</h3>);
      key += 1;
      index += 1;
      continue;
    }
    if (line.startsWith("## ") || line.startsWith("# ")) {
      const text = line.startsWith("## ") ? line.slice(3) : line.slice(2);
      blocks.push(<h2 key={key}>{inline(text, `h-${key}`)}</h2>);
      key += 1;
      index += 1;
      continue;
    }
    if (/^[-*] /.test(line)) {
      const items: ReactNode[] = [];
      while (index < lines.length && /^[-*] /.test(lines[index] ?? "")) {
        items.push(<li key={key}>{inline((lines[index] ?? "").slice(2), `li-${key}`)}</li>);
        key += 1;
        index += 1;
      }
      blocks.push(<ul key={key}>{items}</ul>);
      key += 1;
      continue;
    }
    const paragraph = [line];
    index += 1;
    while (index < lines.length && (lines[index] ?? "").trim() && !/^(#{1,3} |[-*] )/.test(lines[index] ?? "")) {
      paragraph.push(lines[index] ?? "");
      index += 1;
    }
    blocks.push(<p key={key}>{inline(paragraph.join(" "), `p-${key}`)}</p>);
    key += 1;
  }
  return <div className="journal-prose admin-preview">{blocks}</div>;
}
