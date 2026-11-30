"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { AdminCopy, AdminLang } from "@/lib/admin/copy";
import { chooseAdminLang } from "@/lib/admin/user-actions";

const links = [
  { href: "/admin", key: "home" },
  { href: "/admin/blog", key: "blog" },
  { href: "/admin/help", key: "help" },
  { href: "/admin/reports", key: "reports" },
  { href: "/admin/users", key: "users" },
] as const;

export function AdminNav({ copy, lang }: { copy: AdminCopy; lang: AdminLang }) {
  const path = usePathname() || "/admin";
  return (
    <aside className="admin-side">
      <p className="admin-brand">
        The Old <i>Wardrobe</i>
        <small>{copy.brand}</small>
      </p>
      <nav aria-label={copy.brand}>
        {links.map((item) => {
          const active = item.href === "/admin" ? path === "/admin" : path.startsWith(item.href);
          return (
            <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined}>
              {copy.nav[item.key]}
            </Link>
          );
        })}
        <span className="admin-soon">
          {copy.nav.listings}
          <small>{copy.nav.soon}</small>
        </span>
      </nav>
      <div className="admin-lang">
        <form action={chooseAdminLang}>
          <input type="hidden" name="lang" value="mk" />
          <button type="submit" aria-current={lang === "mk" ? "true" : undefined}>
            {copy.langMk}
          </button>
        </form>
        <form action={chooseAdminLang}>
          <input type="hidden" name="lang" value="en" />
          <button type="submit" aria-current={lang === "en" ? "true" : undefined}>
            {copy.langEn}
          </button>
        </form>
      </div>
      <Link className="admin-site" href="/mk">
        {copy.nav.site}
      </Link>
    </aside>
  );
}
