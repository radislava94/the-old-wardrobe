"use server";

import { and, eq, gte, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { getSession } from "../auth/session";
import { getDb } from "../db/client";
import { helpReplies, helpTickets } from "../db/schema";
import { helpRateLimited, parseHelpDraft } from "../help/parse";
import { sendEmail } from "../mail";
import { helpPath } from "../paths";
import { requireAdmin } from "./access";

export type HelpFormState = { error: "fields" | "email" | "message" | "link" | "rate" | null };

export async function submitHelpTicket(
  _previous: HelpFormState,
  formData: FormData,
): Promise<HelpFormState> {
  const country = String(formData.get("country") ?? "");
  const parsed = parseHelpDraft({
    country,
    name: String(formData.get("name") ?? ""),
    email: String(formData.get("email") ?? ""),
    link: String(formData.get("link") ?? ""),
    message: String(formData.get("message") ?? ""),
    website: String(formData.get("website") ?? ""),
  });
  if (!parsed.ok) {
    if (parsed.code === "spam") redirect(`${helpPath(knownCountry(country))}?sent=1`);
    return { error: parsed.code };
  }
  if (!process.env.DATABASE_URL?.trim()) return { error: "fields" };
  const db = getDb();
  const since = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const recent = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(helpTickets)
    .where(and(eq(helpTickets.email, parsed.value.email), gte(helpTickets.createdAt, since)));
  if (helpRateLimited(Number(recent[0]?.n ?? 0))) return { error: "rate" };
  const session = await getSession();
  await db.insert(helpTickets).values({
    id: `hlp_${crypto.randomUUID().replaceAll("-", "").slice(0, 16)}`,
    country: parsed.value.country,
    name: parsed.value.name,
    email: parsed.value.email,
    link: parsed.value.link,
    message: parsed.value.message,
    status: "open",
    userId: session?.user.id ?? null,
    createdAt: new Date().toISOString(),
  });
  redirect(`${helpPath(parsed.value.country)}?sent=1`);
}

function knownCountry(value: string) {
  return value === "bg" || value === "sr-rs" || value === "sq-al" || value === "mk" ? value : "mk";
}

export async function replyToTicket(ticketId: string, body: string) {
  await requireAdmin();
  const text = body.trim();
  if (text.length < 1 || text.length > 4000) return { ok: false as const, error: "fields" as const };
  const db = getDb();
  const rows = await db.select().from(helpTickets).where(eq(helpTickets.id, ticketId)).limit(1);
  const ticket = rows[0];
  if (!ticket) return { ok: false as const, error: "fields" as const };
  const emailed = await sendEmail({
    to: ticket.email,
    subject: "The Old Wardrobe",
    text,
  });
  await db.insert(helpReplies).values({
    id: `hlr_${crypto.randomUUID().replaceAll("-", "").slice(0, 16)}`,
    ticketId,
    body: text,
    createdAt: new Date().toISOString(),
    emailed,
  });
  await db.update(helpTickets).set({ status: "answered" }).where(eq(helpTickets.id, ticketId));
  return { ok: true as const, emailed };
}

export async function setTicketStatus(ticketId: string, status: "open" | "answered" | "closed") {
  await requireAdmin();
  await getDb().update(helpTickets).set({ status }).where(eq(helpTickets.id, ticketId));
}
