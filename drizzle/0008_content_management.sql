CREATE TABLE "term_redirects" (
	"kind" varchar(10) NOT NULL,
	"from_slug" varchar(80) NOT NULL,
	"to_slug" varchar(80) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "term_redirects_kind_from_slug_pk" PRIMARY KEY("kind","from_slug"),
	CONSTRAINT "term_redirects_kind" CHECK (kind IN ('category', 'tag', 'topic', 'author')),
	CONSTRAINT "term_redirects_from_format" CHECK (from_slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
	CONSTRAINT "term_redirects_to_format" CHECK (to_slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
	CONSTRAINT "term_redirects_no_loop" CHECK ("term_redirects"."from_slug" <> "term_redirects"."to_slug")
);
--> statement-breakpoint
CREATE TABLE "content_changes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"source" varchar(10) NOT NULL,
	"entity" varchar(20) NOT NULL,
	"entity_id" varchar(255) NOT NULL,
	"action" varchar(20) NOT NULL,
	"summary" varchar(500) NOT NULL,
	"ip_hash" varchar(64),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "content_changes_source" CHECK (source IN ('manage', 'script')),
	CONSTRAINT "content_changes_entity" CHECK (entity IN ('post', 'category', 'tag', 'topic', 'author', 'comment', 'image', 'settings')),
	CONSTRAINT "content_changes_action" CHECK (action IN ('create', 'update', 'publish', 'schedule', 'unpublish', 'archive', 'restore', 'feature', 'unfeature', 'rename_slug', 'merge', 'delete', 'moderate', 'upload', 'reorder')),
	CONSTRAINT "content_changes_script_no_ip" CHECK ("content_changes"."source" = 'manage' OR "content_changes"."ip_hash" IS NULL)
);
--> statement-breakpoint
ALTER TABLE "tags" ADD COLUMN "updated_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "topics" ADD COLUMN "updated_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "site_settings" ADD COLUMN "picture_news_category_id" uuid;--> statement-breakpoint
CREATE INDEX "term_redirects_to_idx" ON "term_redirects" USING btree ("kind","to_slug");--> statement-breakpoint
CREATE INDEX "content_changes_item_idx" ON "content_changes" USING btree ("entity","entity_id","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "content_changes_created_idx" ON "content_changes" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "content_changes_uploads_idx" ON "content_changes" USING btree ("entity","action") WHERE "content_changes"."entity" = 'image' AND "content_changes"."action" = 'upload';--> statement-breakpoint
ALTER TABLE "site_settings" ADD CONSTRAINT "site_settings_picture_news_category_id_categories_id_fk" FOREIGN KEY ("picture_news_category_id") REFERENCES "public"."categories"("id") ON DELETE set null ON UPDATE no action;