import type { Metadata } from "next";
import { AdminNav } from "@/components/admin/nav";
import { requireAdmin } from "@/lib/admin/access";
import { adminText } from "@/lib/admin/lang";
import { fontClassName } from "@/lib/fonts";
import "../globals.css";

export const metadata: Metadata = {
  title: "Админ · The Old Wardrobe",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  const { lang, copy } = await adminText();
  return (
    <html lang={lang === "en" ? "en" : "mk"} className={fontClassName}>
      <body>
        <div className="admin-shell">
          <AdminNav copy={copy} lang={lang} />
          <div className="admin-main">{children}</div>
        </div>
      </body>
    </html>
  );
}
