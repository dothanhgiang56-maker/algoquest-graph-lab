ALTER TABLE "submissions" ALTER COLUMN "user_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "submissions" ADD COLUMN "browser_key" text;--> statement-breakpoint
CREATE UNIQUE INDEX "submission_browser_request_unique" ON "submissions" USING btree ("browser_key","idempotency_key");--> statement-breakpoint
CREATE INDEX "submission_browser_time_idx" ON "submissions" USING btree ("browser_key","submitted_at");--> statement-breakpoint
ALTER TABLE "submissions" ADD CONSTRAINT "submission_owner" CHECK (("submissions"."user_id" IS NOT NULL) <> ("submissions"."browser_key" IS NOT NULL));