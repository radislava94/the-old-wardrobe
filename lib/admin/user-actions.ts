"use server";

import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { getDb } from "../db/client";
import { profiles } from "../db/schema";
import { requireAdmin } from "./access";
import type { AdminLang } from "./copy";

export async function setUserBlocked(profileId: string, blocked: boolean) {
  await requireAdmin();
  if (!profileId) return;
  await getDb().update(profiles).set({ blocked }).where(eq(profiles.id, profileId));
}

export async function setAdminLang(lang: AdminLang) {
  await requireAdmin();
  const jar = await cookies();
  jar.set("ow_admin_lang", lang, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
}

export async function chooseAdminLang(formData: FormData) {
  await setAdminLang(formData.get("lang") === "en" ? "en" : "mk");
}
