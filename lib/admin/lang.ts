import { cookies } from "next/headers";
import { adminCopy, type AdminLang } from "./copy";

export async function adminLang(): Promise<AdminLang> {
  const jar = await cookies();
  return jar.get("ow_admin_lang")?.value === "en" ? "en" : "mk";
}

export async function adminText() {
  const lang = await adminLang();
  return { lang, copy: adminCopy(lang) };
}
