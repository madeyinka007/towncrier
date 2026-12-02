CREATE TABLE "post_view_events" (
	"post_id" uuid NOT NULL,
	"visitor_id" uuid NOT NULL,
	"view_date" date NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "post_view_events_post_visitor_day_unique" UNIQUE("post_id","visitor_id","view_date")
);
--> statement-breakpoint
ALTER TABLE "post_view_events" ADD CONSTRAINT "post_view_events_post_id_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."posts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "post_view_events_post_date_idx" ON "post_view_events" USING btree ("post_id","view_date");