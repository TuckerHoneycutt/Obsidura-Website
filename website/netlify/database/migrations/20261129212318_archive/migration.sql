CREATE TABLE "archive_entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"number" integer GENERATED ALWAYS AS IDENTITY (sequence name "archive_entries_number_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"author" text NOT NULL,
	"title" text NOT NULL,
	"body" text NOT NULL,
	"published_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by_user_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "archive_entries_number_positive" CHECK ("number" > 0)
);
--> statement-breakpoint
CREATE TABLE "archive_subscribers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"email" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "archive_subscribers_email_normalized" CHECK ("email" = lower(btrim("email")))
);
--> statement-breakpoint
CREATE UNIQUE INDEX "archive_entries_number_key" ON "archive_entries" ("number");--> statement-breakpoint
CREATE INDEX "archive_entries_author_idx" ON "archive_entries" ("author");--> statement-breakpoint
CREATE UNIQUE INDEX "archive_subscribers_email_key" ON "archive_subscribers" ("email");--> statement-breakpoint
ALTER TABLE "archive_entries" ADD CONSTRAINT "archive_entries_created_by_user_id_users_id_fkey" FOREIGN KEY ("created_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL;