CREATE TYPE "public"."tip_status" AS ENUM('new', 'read', 'spam');--> statement-breakpoint
CREATE TABLE "site_settings" (
	"id" boolean PRIMARY KEY DEFAULT true NOT NULL,
	"community_category_id" uuid,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "site_settings_single_row" CHECK ("site_settings"."id" = true)
);
--> statement-breakpoint
CREATE TABLE "tips" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"message" text NOT NULL,
	"name" varchar(80),
	"contact_email" varchar(254),
	"author_id" uuid,
	"source" varchar(200) NOT NULL,
	"ip_hash" char(64) NOT NULL,
	"message_hash" char(64) NOT NULL,
	"status" "tip_status" DEFAULT 'new' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tips_message_length" CHECK (char_length("tips"."message") BETWEEN 10 AND 5000)
);
--> statement-breakpoint
DROP INDEX "posts_author_idx";--> statement-breakpoint
DROP INDEX "post_tags_tag_idx";--> statement-breakpoint
DROP INDEX "post_topics_topic_idx";--> statement-breakpoint
ALTER TABLE "authors" ADD COLUMN "role" varchar(60);--> statement-breakpoint
ALTER TABLE "authors" ADD COLUMN "joined_year" smallint;--> statement-breakpoint
ALTER TABLE "posts" ADD COLUMN "standfirst" varchar(300);--> statement-breakpoint
ALTER TABLE "posts" ADD COLUMN "lead_caption" varchar(250);--> statement-breakpoint
ALTER TABLE "topics" ADD COLUMN "key_post_id" uuid;--> statement-breakpoint
ALTER TABLE "site_settings" ADD CONSTRAINT "site_settings_community_category_id_categories_id_fk" FOREIGN KEY ("community_category_id") REFERENCES "public"."categories"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tips" ADD CONSTRAINT "tips_author_id_authors_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."authors"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "tips_status_created_idx" ON "tips" USING btree ("status","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "tips_duplicate_idx" ON "tips" USING btree ("ip_hash","message_hash","created_at");--> statement-breakpoint
CREATE INDEX "tips_created_idx" ON "tips" USING btree ("created_at");--> statement-breakpoint
ALTER TABLE "topics" ADD CONSTRAINT "topics_key_post_id_posts_id_fk" FOREIGN KEY ("key_post_id") REFERENCES "public"."posts"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "posts_author_status_published_idx" ON "posts" USING btree ("author_id","status","published_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "posts_view_count_idx" ON "posts" USING btree ("view_count" DESC NULLS LAST) WHERE "posts"."status" = 'published';--> statement-breakpoint
CREATE INDEX "post_tags_tag_idx" ON "post_tags" USING btree ("tag_id","post_id");--> statement-breakpoint
CREATE INDEX "post_topics_topic_idx" ON "post_topics" USING btree ("topic_id","post_id");--> statement-breakpoint
ALTER TABLE "authors" ADD CONSTRAINT "authors_joined_year_range" CHECK ("authors"."joined_year" IS NULL OR "authors"."joined_year" BETWEEN 1900 AND 2100);--> statement-breakpoint
ALTER TABLE "posts" ADD CONSTRAINT "posts_lead_caption_needs_image" CHECK ("posts"."lead_caption" IS NULL OR "posts"."featured_image_public_id" IS NOT NULL);--> statement-breakpoint
INSERT INTO "site_settings" ("id") VALUES (true) ON CONFLICT DO NOTHING;