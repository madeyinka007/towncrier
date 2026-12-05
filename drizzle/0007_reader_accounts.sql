CREATE TYPE "public"."reader_provider" AS ENUM('google', 'apple');--> statement-breakpoint
CREATE TABLE "follows" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"account_id" uuid NOT NULL,
	"topic_id" uuid,
	"author_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "follows_one_target" CHECK (num_nonnulls("follows"."topic_id", "follows"."author_id") = 1)
);
--> statement-breakpoint
CREATE TABLE "reader_accounts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" varchar(254) NOT NULL,
	"display_name" varchar(80) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "reader_accounts_display_name_length" CHECK (char_length("reader_accounts"."display_name") >= 1)
);
--> statement-breakpoint
CREATE TABLE "reader_identities" (
	"account_id" uuid NOT NULL,
	"provider" "reader_provider" NOT NULL,
	"subject" varchar(255) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "reader_identities_provider_subject_pk" PRIMARY KEY("provider","subject")
);
--> statement-breakpoint
CREATE TABLE "reader_sessions" (
	"token_hash" char(64) PRIMARY KEY NOT NULL,
	"account_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "saved_articles" (
	"account_id" uuid NOT NULL,
	"post_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "saved_articles_account_id_post_id_pk" PRIMARY KEY("account_id","post_id")
);
--> statement-breakpoint
CREATE TABLE "sign_in_tokens" (
	"token_hash" char(64) PRIMARY KEY NOT NULL,
	"email" varchar(254) NOT NULL,
	"intent" varchar(200),
	"next_path" varchar(500) DEFAULT '/' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"used_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "follows" ADD CONSTRAINT "follows_account_id_reader_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."reader_accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "follows" ADD CONSTRAINT "follows_topic_id_topics_id_fk" FOREIGN KEY ("topic_id") REFERENCES "public"."topics"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "follows" ADD CONSTRAINT "follows_author_id_authors_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."authors"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reader_identities" ADD CONSTRAINT "reader_identities_account_id_reader_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."reader_accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reader_sessions" ADD CONSTRAINT "reader_sessions_account_id_reader_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."reader_accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "saved_articles" ADD CONSTRAINT "saved_articles_account_id_reader_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."reader_accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "saved_articles" ADD CONSTRAINT "saved_articles_post_id_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."posts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "follows_account_topic_idx" ON "follows" USING btree ("account_id","topic_id") WHERE "follows"."topic_id" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "follows_account_author_idx" ON "follows" USING btree ("account_id","author_id") WHERE "follows"."author_id" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "reader_accounts_email_lower_idx" ON "reader_accounts" USING btree (lower("email"));--> statement-breakpoint
CREATE INDEX "reader_identities_account_idx" ON "reader_identities" USING btree ("account_id");--> statement-breakpoint
CREATE INDEX "reader_sessions_account_idx" ON "reader_sessions" USING btree ("account_id");--> statement-breakpoint
CREATE INDEX "reader_sessions_expires_idx" ON "reader_sessions" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "saved_articles_account_created_idx" ON "saved_articles" USING btree ("account_id","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "sign_in_tokens_expires_idx" ON "sign_in_tokens" USING btree ("expires_at");