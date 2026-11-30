import { sql } from "drizzle-orm";
import { notFound } from "next/navigation";
import { getSession } from "../auth/session";
import { rowsOf } from "../db/rows";
import { getDb } from "../db/client";
import { isServerAdmin } from "../moderation/moderation";

export type AdminPerson = { id: string; email: string; name: string };

let roleColumn: boolean | null = null;

export function parseAdminEmails(raw: string | undefined): string[] {
  return (raw ?? "")
    .split(",")
    .map((part) => part.trim().toLowerCase())
    .filter((part) => part.includes("@") && !part.includes(" ") && part.length <= 200);
}

export function isListedAdmin(email: string | null | undefined, raw: string | undefined): boolean {
  if (!email) return false;
  return parseAdminEmails(raw).includes(email.trim().toLowerCase());
}

async function storedRole(userId: string): Promise<string | null> {
  if (!process.env.DATABASE_URL?.trim()) return null;
  try {
    const db = getDb();
    if (roleColumn === null) {
      const found = await db.execute(sql`
        select 1 as ok
        from information_schema.columns
        where table_schema = 'public'
          and table_name = 'user'
          and column_name = 'role'
        limit 1
      `);
      roleColumn = rowsOf(found).length > 0;
    }
    if (!roleColumn) return null;
    const result = await db.execute(sql`select role from "user" where id = ${userId} limit 1`);
    const row = rowsOf(result)[0];
    const role = row?.role;
    return typeof role === "string" ? role : null;
  } catch {
    return null;
  }
}

/**
 * ADMIN_EMAILS is the owner list. ADMIN_USER_IDS is the existing moderation
 * allow-list. A `user.role` of admin counts only when that column already exists.
 */
export async function getAdmin(): Promise<AdminPerson | null> {
  const session = await getSession();
  const person = session?.user;
  if (!person?.id || !person.email) return null;
  const allowed =
    isListedAdmin(person.email, process.env.ADMIN_EMAILS) ||
    isServerAdmin(person.id, process.env.ADMIN_USER_IDS) ||
    (await storedRole(person.id)) === "admin";
  if (!allowed) return null;
  return { id: person.id, email: person.email, name: person.name };
}

export async function requireAdmin(): Promise<AdminPerson> {
  const admin = await getAdmin();
  if (!admin) notFound();
  return admin;
}
