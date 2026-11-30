import { and, desc, eq, gte, ne, sql } from "drizzle-orm";
import { isCountry } from "../countries";
import { getDb } from "../db/client";
import { helpTickets, listingReports, listings, orders, profiles, user } from "../db/schema";
import { listingPath } from "../paths";
import { requireAdmin } from "./access";

export type ActivityKind = "listing" | "order" | "user" | "ticket" | "report";

export type ActivityItem = {
  id: string;
  kind: ActivityKind;
  label: string;
  when: string;
  href?: string;
};

export type DashboardData =
  | { ok: false }
  | {
      ok: true;
      listingsToday: number;
      listingsWeek: number;
      liveListings: number;
      orders: { pending: number; paid: number; refused: number; cancelled: number };
      usersToday: number;
      usersWeek: number;
      activeSellers: number;
      openTickets: number;
      openReports: number;
      activity: ActivityItem[];
    };

function isoDay(offset: number): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() - offset);
  return date.toISOString().slice(0, 10);
}

function asNumber(value: unknown): number {
  const number = Number(value ?? 0);
  return Number.isFinite(number) ? number : 0;
}

export async function loadDashboard(): Promise<DashboardData> {
  await requireAdmin();
  const today = isoDay(0);
  const week = isoDay(6);
  const todayStart = new Date(`${today}T00:00:00.000Z`);
  const weekStart = new Date(`${week}T00:00:00.000Z`);
  const live = and(
    eq(listings.visibility, "public"),
    ne(listings.moderation, "hidden"),
    eq(listings.status, "available"),
  );
  try {
    const db = getDb();
    const countOf = async (rows: Promise<{ n: unknown }[]>) => asNumber((await rows)[0]?.n);
    const [
      listingsToday,
      listingsWeek,
      liveListings,
      orderRows,
      usersToday,
      usersWeek,
      activeSellers,
      openTickets,
      openReports,
      recentListings,
      recentOrders,
      recentUsers,
      recentTickets,
      recentReports,
    ] = await Promise.all([
      countOf(db.select({ n: sql<number>`count(*)::int` }).from(listings).where(gte(listings.createdAt, today))),
      countOf(db.select({ n: sql<number>`count(*)::int` }).from(listings).where(gte(listings.createdAt, week))),
      countOf(db.select({ n: sql<number>`count(*)::int` }).from(listings).where(live)),
      db
        .select({ status: orders.codStatus, n: sql<number>`count(*)::int` })
        .from(orders)
        .groupBy(orders.codStatus),
      countOf(db.select({ n: sql<number>`count(*)::int` }).from(user).where(gte(user.createdAt, todayStart))),
      countOf(db.select({ n: sql<number>`count(*)::int` }).from(user).where(gte(user.createdAt, weekStart))),
      countOf(
        db
          .select({ n: sql<number>`count(distinct ${listings.sellerId})::int` })
          .from(listings)
          .where(live),
      ),
      countOf(
        db.select({ n: sql<number>`count(*)::int` }).from(helpTickets).where(eq(helpTickets.status, "open")),
      ),
      countOf(
        db
          .select({ n: sql<number>`count(*)::int` })
          .from(listingReports)
          .where(eq(listingReports.status, "open")),
      ),
      db
        .select({
          id: listings.id,
          title: listings.title,
          country: listings.country,
          slug: listings.slug,
          createdAt: listings.createdAt,
        })
        .from(listings)
        .orderBy(desc(listings.createdAt))
        .limit(6),
      db
        .select({
          id: orders.id,
          status: orders.codStatus,
          createdAt: orders.createdAt,
          country: profiles.country,
        })
        .from(orders)
        .innerJoin(profiles, eq(profiles.id, orders.buyerId))
        .orderBy(desc(orders.createdAt))
        .limit(6),
      db
        .select({ id: user.id, name: user.name, createdAt: user.createdAt })
        .from(user)
        .orderBy(desc(user.createdAt))
        .limit(6),
      db
        .select({ id: helpTickets.id, name: helpTickets.name, createdAt: helpTickets.createdAt })
        .from(helpTickets)
        .orderBy(desc(helpTickets.createdAt))
        .limit(6),
      db
        .select({
          id: listingReports.id,
          createdAt: listingReports.createdAt,
          title: listings.title,
        })
        .from(listingReports)
        .innerJoin(listings, eq(listings.id, listingReports.listingId))
        .orderBy(desc(listingReports.createdAt))
        .limit(6),
    ]);

    const ordersByStatus = { pending: 0, paid: 0, refused: 0, cancelled: 0 };
    for (const row of orderRows) {
      if (
        row.status === "pending" ||
        row.status === "paid" ||
        row.status === "refused" ||
        row.status === "cancelled"
      ) {
        ordersByStatus[row.status] = asNumber(row.n);
      }
    }

    const activity: ActivityItem[] = [
      ...recentListings.map((row) => ({
        id: `listing-${row.id}`,
        kind: "listing" as const,
        label: row.title,
        when: row.createdAt,
        href: isCountry(row.country) ? listingPath(row.country, row.slug) : undefined,
      })),
      ...recentOrders.map((row) => ({
        id: `order-${row.id}`,
        kind: "order" as const,
        label: `${row.id} · ${row.status}`,
        when: row.createdAt,
        href: isCountry(row.country) ? `/${row.country}/order/${row.id}` : undefined,
      })),
      ...recentUsers.map((row) => ({
        id: `user-${row.id}`,
        kind: "user" as const,
        label: row.name,
        when: row.createdAt.toISOString().slice(0, 10),
        href: "/admin/users",
      })),
      ...recentTickets.map((row) => ({
        id: `ticket-${row.id}`,
        kind: "ticket" as const,
        label: row.name,
        when: row.createdAt.slice(0, 10),
        href: `/admin/help/${row.id}`,
      })),
      ...recentReports.map((row) => ({
        id: `report-${row.id}`,
        kind: "report" as const,
        label: row.title,
        when: row.createdAt,
        href: "/admin/reports",
      })),
    ]
      .sort((a, b) => (a.when < b.when ? 1 : -1))
      .slice(0, 12);

    return {
      ok: true,
      listingsToday,
      listingsWeek,
      liveListings,
      orders: ordersByStatus,
      usersToday,
      usersWeek,
      activeSellers,
      openTickets,
      openReports,
      activity,
    };
  } catch {
    return { ok: false };
  }
}
