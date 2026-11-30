"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { notFound } from "next/navigation";
import { isCountry } from "../countries";
import { getDb } from "../db/client";
import { listingReports, listings } from "../db/schema";
import { requireAdmin } from "./access";

export async function setListingHidden(listingId: string, hidden: boolean) {
  const admin = await requireAdmin();
  const db = getDb();
  const rows = await db.select().from(listings).where(eq(listings.id, listingId)).limit(1);
  const listing = rows[0];
  if (!listing || !isCountry(listing.country)) notFound();
  await db
    .update(listings)
    .set({
      moderation: hidden ? "hidden" : "kept",
      moderationDecidedBy: admin.id,
      moderationDecidedAt: new Date().toISOString(),
    })
    .where(eq(listings.id, listingId));
  if (hidden) {
    await db.update(listingReports).set({ status: "closed" }).where(eq(listingReports.listingId, listingId));
  }
  revalidatePath(`/${listing.country}/listing/${listing.slug}`);
  revalidatePath(`/${listing.country}`);
}

export async function dismissReport(reportId: string) {
  await requireAdmin();
  await getDb().update(listingReports).set({ status: "closed" }).where(eq(listingReports.id, reportId));
}
