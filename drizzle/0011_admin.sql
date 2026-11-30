CREATE TABLE "blog_posts" (
	"id" text PRIMARY KEY NOT NULL,
	"topic" text NOT NULL,
	"country" text NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"excerpt" text NOT NULL,
	"body" text NOT NULL,
	"published" date NOT NULL,
	"categories" text NOT NULL,
	"cities" text NOT NULL,
	"cover_url" text,
	"visible" boolean DEFAULT true NOT NULL,
	"updated_at" text NOT NULL,
	CONSTRAINT "blog_posts_country" CHECK ("blog_posts"."country" in ('mk', 'bg', 'sr-rs', 'sq-al'))
);
--> statement-breakpoint
CREATE TABLE "blog_seed" (
	"id" text PRIMARY KEY NOT NULL,
	"seeded_at" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "help_replies" (
	"id" text PRIMARY KEY NOT NULL,
	"ticket_id" text NOT NULL,
	"body" text NOT NULL,
	"created_at" text NOT NULL,
	"emailed" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "help_tickets" (
	"id" text PRIMARY KEY NOT NULL,
	"country" text NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"link" text,
	"message" text NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"user_id" text,
	"created_at" text NOT NULL,
	CONSTRAINT "help_tickets_country" CHECK ("help_tickets"."country" in ('mk', 'bg', 'sr-rs', 'sq-al')),
	CONSTRAINT "help_tickets_status" CHECK ("help_tickets"."status" in ('open', 'answered', 'closed'))
);
--> statement-breakpoint
ALTER TABLE "listing_reports" ADD COLUMN "status" text DEFAULT 'open' NOT NULL;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "blocked" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "help_replies" ADD CONSTRAINT "help_replies_ticket_id_help_tickets_id_fk" FOREIGN KEY ("ticket_id") REFERENCES "public"."help_tickets"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "blog_posts_country_slug" ON "blog_posts" USING btree ("country","slug");--> statement-breakpoint
CREATE UNIQUE INDEX "blog_posts_country_topic" ON "blog_posts" USING btree ("country","topic");--> statement-breakpoint
CREATE INDEX "blog_posts_topic" ON "blog_posts" USING btree ("topic");--> statement-breakpoint
CREATE INDEX "help_replies_ticket" ON "help_replies" USING btree ("ticket_id");--> statement-breakpoint
CREATE INDEX "help_tickets_status" ON "help_tickets" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "help_tickets_email" ON "help_tickets" USING btree ("email");--> statement-breakpoint
CREATE INDEX "listing_reports_status" ON "listing_reports" USING btree ("status");--> statement-breakpoint
ALTER TABLE "listing_reports" ADD CONSTRAINT "listing_reports_status" CHECK ("listing_reports"."status" in ('open', 'closed'));