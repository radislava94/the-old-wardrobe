import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  index,
  integer,
  numeric,
  pgTable,
  text,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export { account, session, user, verification } from "./auth-schema";

/**
 * Marketplace people. One row buys and sells.
 * Auth accounts (added with Better Auth) point here; the seeded
 * sellers and buyers have no login.
 */
export const profiles = pgTable(
  "profiles",
  {
    id: text("id").primaryKey(),
    handle: text("handle").notNull(),
    name: text("name").notNull(),
    city: text("city").notNull(),
    country: text("country").notNull(),
    memberSince: date("member_since", { mode: "string" }).notNull(),
    bio: text("bio").notNull(),
    /** Set when this person signs in. Seeded sellers stay null. */
    authUserId: text("auth_user_id").unique(),
    /** Private persons and businesses use the same account. */
    sellerKind: text("seller_kind").notNull().default("private"),
    /** Placeholder only. Nothing sends an SMS. */
    phoneVerified: boolean("phone_verified").notNull().default(false),
    /** A blocked person cannot sell or place an order. */
    blocked: boolean("blocked").notNull().default(false),
  },
  (table) => [
    uniqueIndex("profiles_country_handle").on(table.country, table.handle),
    check(
      "profiles_country",
      sql`${table.country} in ('mk', 'bg', 'sr-rs', 'sq-al')`,
    ),
    check("profiles_seller_kind", sql`${table.sellerKind} in ('private', 'business')`),
  ],
);

export const listings = pgTable(
  "listings",
  {
    id: text("id").primaryKey(),
    slug: text("slug").notNull(),
    country: text("country").notNull(),
    sellerId: text("seller_id")
      .notNull()
      .references(() => profiles.id),
    title: text("title").notNull(),
    description: text("description").notNull(),
    category: text("category").notNull(),
    priceAmount: integer("price_amount").notNull(),
    currency: text("currency").notNull(),
    size: text("size").notNull(),
    era: text("era").notNull(),
    condition: text("condition").notNull(),
    city: text("city").notNull(),
    status: text("status").notNull(),
    photo: text("photo").notNull(),
    createdAt: date("created_at", { mode: "string" }).notNull(),
    brand: text("brand"),
    photoUrl: text("photo_url"),
    /** This piece ships free. Separate from a bundle threshold. */
    freeShipping: boolean("free_shipping").notNull().default(false),
    /** Bundle total, in `currency`, at which shipping becomes free. */
    freeShippingOver: integer("free_shipping_over"),
    /** Separate from moderation. Drafts are not on the public site. */
    visibility: text("visibility").notNull().default("public"),
    /** False for a legacy single photo. Three verified photos set it. */
    photosCompliant: boolean("photos_compliant").notNull().default(false),
    /** Separate from visibility. A person decides kept and hidden. */
    moderation: text("moderation").notNull().default("clear"),
    /** Profile id of the admin who decided. Not a name or email. */
    moderationDecidedBy: text("moderation_decided_by"),
    moderationDecidedAt: text("moderation_decided_at"),
  },
  (table) => [
    uniqueIndex("listings_country_slug").on(table.country, table.slug),
    index("listings_country_created").on(table.country, table.createdAt),
    index("listings_seller").on(table.sellerId),
    check(
      "listings_country",
      sql`${table.country} in ('mk', 'bg', 'sr-rs', 'sq-al')`,
    ),
    check(
      "listings_currency",
      sql`${table.currency} in ('MKD', 'EUR', 'RSD', 'ALL')`,
    ),
    check(
      "listings_category",
      sql`${table.category} in ('dresses', 'coats', 'knitwear', 'denim', 'accessories')`,
    ),
    check("listings_status", sql`${table.status} in ('available', 'sold')`),
    check("listings_price_positive", sql`${table.priceAmount} > 0`),
    check(
      "listings_free_shipping_over",
      sql`${table.freeShippingOver} is null or ${table.freeShippingOver} > 0`,
    ),
    check("listings_visibility", sql`${table.visibility} in ('draft', 'public', 'sold')`),
    check(
      "listings_moderation",
      sql`${table.moderation} in ('clear', 'queued', 'kept', 'hidden')`,
    ),
  ],
);

export const listingPhotos = pgTable(
  "listing_photos",
  {
    id: text("id").primaryKey(),
    listingId: text("listing_id")
      .notNull()
      .references(() => listings.id),
    ownerId: text("owner_id").notNull(),
    status: text("status").notNull(),
    contentType: text("content_type"),
    byteSize: integer("byte_size"),
    pathname: text("pathname").notNull(),
    contentHash: text("content_hash"),
    url: text("url"),
  },
  (table) => [
    uniqueIndex("listing_photos_pathname").on(table.pathname),
    index("listing_photos_listing").on(table.listingId),
    check(
      "listing_photos_status",
      sql`${table.status} in ('pending', 'ready', 'failed', 'deleted')`,
    ),
    check(
      "listing_photos_type",
      sql`${table.contentType} is null or ${table.contentType} in ('image/jpeg', 'image/png', 'image/webp')`,
    ),
  ],
);

/**
 * A person reviews these. Evidence has no contact details.
 * Rows are deleted after `retain_until`.
 */
export const moderationFlags = pgTable(
  "moderation_flags",
  {
    id: text("id").primaryKey(),
    listingId: text("listing_id")
      .notNull()
      .references(() => listings.id),
    evidence: text("evidence").notNull(),
    confidence: integer("confidence").notNull(),
    provenance: text("provenance").notNull(),
    openedAt: text("opened_at").notNull(),
    retainUntil: text("retain_until").notNull(),
    decidedBy: text("decided_by"),
    decidedAt: text("decided_at"),
  },
  (table) => [
    index("moderation_flags_listing").on(table.listingId),
    check("moderation_flags_confidence", sql`${table.confidence} between 0 and 100`),
  ],
);

/** Decision trail. Actor is a profile id or the rule name, never an email. */
export const moderationLogs = pgTable(
  "moderation_logs",
  {
    id: text("id").primaryKey(),
    listingId: text("listing_id")
      .notNull()
      .references(() => listings.id),
    flagId: text("flag_id").notNull(),
    fromState: text("from_state").notNull(),
    toState: text("to_state").notNull(),
    actorId: text("actor_id").notNull(),
    at: text("at").notNull(),
    retainUntil: text("retain_until").notNull(),
  },
  (table) => [
    index("moderation_logs_listing").on(table.listingId),
    check(
      "moderation_logs_states",
      sql`${table.fromState} in ('clear', 'queued', 'kept', 'hidden') and ${table.toState} in ('clear', 'queued', 'kept', 'hidden')`,
    ),
  ],
);

/**
 * `firstParty` is false for the seeded sample copy. Pages may add
 * aggregateRating only when every stored review was collected from a buyer.
 */
/** A buyer saved a listing. One row per person per piece. */
export const favourites = pgTable(
  "favourites",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    listingId: text("listing_id")
      .notNull()
      .references(() => listings.id, { onDelete: "cascade" }),
    createdAt: date("created_at", { mode: "string" }).notNull(),
  },
  (table) => [
    uniqueIndex("favourites_user_listing").on(table.userId, table.listingId),
    index("favourites_listing").on(table.listingId),
  ],
);

/**
 * A stored offer. Nothing is captured or paid.
 * `buyer` is a buyer offering on a listing.
 * `seller` is a private offer to someone who saved that listing.
 */
export const offers = pgTable(
  "offers",
  {
    id: text("id").primaryKey(),
    listingId: text("listing_id")
      .notNull()
      .references(() => listings.id, { onDelete: "cascade" }),
    fromUserId: text("from_user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    toUserId: text("to_user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    amount: integer("amount").notNull(),
    currency: text("currency").notNull(),
    kind: text("kind").notNull(),
    note: text("note"),
    /** Seller's answer to a buyer offer. Nothing is paid either way. */
    status: text("status").notNull().default("pending"),
    createdAt: date("created_at", { mode: "string" }).notNull(),
  },
  (table) => [
    index("offers_listing").on(table.listingId),
    index("offers_to").on(table.toUserId),
    check("offers_kind", sql`${table.kind} in ('buyer', 'seller')`),
    check("offers_amount_positive", sql`${table.amount} > 0`),
    check("offers_currency", sql`${table.currency} in ('MKD', 'EUR', 'RSD', 'ALL')`),
    check("offers_status", sql`${table.status} in ('pending', 'accepted', 'declined')`),
  ],
);

/** Listings one buyer grouped from a single seller. Not a charge. */
export const bundles = pgTable(
  "bundles",
  {
    id: text("id").primaryKey(),
    buyerId: text("buyer_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    sellerId: text("seller_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    createdAt: date("created_at", { mode: "string" }).notNull(),
  },
  (table) => [uniqueIndex("bundles_buyer_seller").on(table.buyerId, table.sellerId)],
);

export const bundleItems = pgTable(
  "bundle_items",
  {
    bundleId: text("bundle_id")
      .notNull()
      .references(() => bundles.id, { onDelete: "cascade" }),
    listingId: text("listing_id")
      .notNull()
      .references(() => listings.id, { onDelete: "cascade" }),
  },
  (table) => [uniqueIndex("bundle_items_unique").on(table.bundleId, table.listingId)],
);

const money = (name: string) => numeric(name, { precision: 12, scale: 2 });

/** Cash on delivery. The buyer pays the courier. The platform fee is not in that cash. */
export const orders = pgTable(
  "orders",
  {
    id: text("id").primaryKey(),
    buyerId: text("buyer_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    sellerId: text("seller_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    merchandiseTotal: money("merchandise_total").notNull(),
    shippingAmount: money("shipping_amount"),
    shippingPaidBy: text("shipping_paid_by").notNull(),
    buyerCashDue: money("buyer_cash_due").notNull(),
    commissionAmount: money("commission_amount").notNull(),
    sellerPayoutAmount: money("seller_payout_amount").notNull(),
    currency: text("currency").notNull(),
    commissionRate: numeric("commission_rate", { precision: 6, scale: 4 }).notNull(),
    thresholdAmount: money("threshold_amount").notNull(),
    capAmount: money("cap_amount").notNull(),
    rateReason: text("rate_reason").notNull(),
    remitTo: text("remit_to").notNull(),
    codStatus: text("cod_status").notNull(),
    courierName: text("courier_name"),
    createdAt: date("created_at", { mode: "string" }).notNull(),
  },
  (table) => [
    index("orders_buyer").on(table.buyerId),
    index("orders_seller").on(table.sellerId),
    check("orders_shipping_paid_by", sql`${table.shippingPaidBy} in ('buyer', 'seller')`),
    check(
      "orders_rate_reason",
      sql`${table.rateReason} in ('launch_promo', 'welcome_sale', 'under_threshold', 'standard')`,
    ),
    check("orders_remit_to", sql`${table.remitTo} in ('seller', 'platform')`),
    check(
      "orders_cod_status",
      sql`${table.codStatus} in ('pending', 'paid', 'refused', 'cancelled')`,
    ),
    check("orders_currency", sql`${table.currency} in ('MKD', 'EUR', 'RSD', 'ALL')`),
  ],
);

export const orderItems = pgTable(
  "order_items",
  {
    orderId: text("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    listingId: text("listing_id")
      .notNull()
      .references(() => listings.id),
    title: text("title").notNull(),
    priceAmount: money("price_amount").notNull(),
  },
  (table) => [index("order_items_order").on(table.orderId)],
);

/** A person reported a listing. One row per person per listing. */
export const listingReports = pgTable(
  "listing_reports",
  {
    id: text("id").primaryKey(),
    listingId: text("listing_id")
      .notNull()
      .references(() => listings.id, { onDelete: "cascade" }),
    reporterId: text("reporter_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    reason: text("reason").notNull(),
    note: text("note"),
    createdAt: date("created_at", { mode: "string" }).notNull(),
    /** open until an admin hides, restores, or dismisses it. */
    status: text("status").notNull().default("open"),
  },
  (table) => [
    uniqueIndex("listing_reports_listing_reporter").on(table.listingId, table.reporterId),
    index("listing_reports_listing").on(table.listingId),
    index("listing_reports_status").on(table.status),
    check(
      "listing_reports_reason",
      sql`${table.reason} in ('not_as_described', 'prohibited', 'other')`,
    ),
    check("listing_reports_status", sql`${table.status} in ('open', 'closed')`),
  ],
);

export const reviews = pgTable(
  "reviews",
  {
    id: text("id").primaryKey(),
    sellerId: text("seller_id")
      .notNull()
      .references(() => profiles.id),
    buyerId: text("buyer_id")
      .notNull()
      .references(() => profiles.id),
    orderId: text("order_id").notNull(),
    listingId: text("listing_id")
      .notNull()
      .references(() => listings.id),
    stars: integer("stars").notNull(),
    comment: text("comment").notNull(),
    createdAt: date("created_at", { mode: "string" }).notNull(),
    country: text("country").notNull(),
    firstParty: boolean("first_party").notNull().default(false),
  },
  (table) => [
    uniqueIndex("reviews_order_id").on(table.orderId),
    index("reviews_seller").on(table.sellerId),
    check("reviews_stars_range", sql`${table.stars} between 1 and 5`),
    check(
      "reviews_country",
      sql`${table.country} in ('mk', 'bg', 'sr-rs', 'sq-al')`,
    ),
  ],
);

/** One row per locale. Rows that share `topic` are the same article. */
export const blogPosts = pgTable(
  "blog_posts",
  {
    id: text("id").primaryKey(),
    topic: text("topic").notNull(),
    country: text("country").notNull(),
    slug: text("slug").notNull(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    excerpt: text("excerpt").notNull(),
    body: text("body").notNull(),
    published: date("published", { mode: "string" }).notNull(),
    /** JSON array of category keys. */
    categories: text("categories").notNull(),
    /** JSON array of city names. */
    cities: text("cities").notNull(),
    coverUrl: text("cover_url"),
    visible: boolean("visible").notNull().default(true),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    uniqueIndex("blog_posts_country_slug").on(table.country, table.slug),
    uniqueIndex("blog_posts_country_topic").on(table.country, table.topic),
    index("blog_posts_topic").on(table.topic),
    check("blog_posts_country", sql`${table.country} in ('mk', 'bg', 'sr-rs', 'sq-al')`),
  ],
);

/** Set once the file articles have been copied in. Later deploys leave edits and deletes alone. */
export const blogSeed = pgTable("blog_seed", {
  id: text("id").primaryKey(),
  seededAt: text("seeded_at").notNull(),
});

export const helpTickets = pgTable(
  "help_tickets",
  {
    id: text("id").primaryKey(),
    country: text("country").notNull(),
    name: text("name").notNull(),
    email: text("email").notNull(),
    link: text("link"),
    message: text("message").notNull(),
    status: text("status").notNull().default("open"),
    userId: text("user_id"),
    createdAt: text("created_at").notNull(),
  },
  (table) => [
    index("help_tickets_status").on(table.status, table.createdAt),
    index("help_tickets_email").on(table.email),
    check("help_tickets_country", sql`${table.country} in ('mk', 'bg', 'sr-rs', 'sq-al')`),
    check("help_tickets_status", sql`${table.status} in ('open', 'answered', 'closed')`),
  ],
);

export const helpReplies = pgTable(
  "help_replies",
  {
    id: text("id").primaryKey(),
    ticketId: text("ticket_id")
      .notNull()
      .references(() => helpTickets.id, { onDelete: "cascade" }),
    body: text("body").notNull(),
    createdAt: text("created_at").notNull(),
    emailed: boolean("emailed").notNull().default(false),
  },
  (table) => [index("help_replies_ticket").on(table.ticketId)],
);
