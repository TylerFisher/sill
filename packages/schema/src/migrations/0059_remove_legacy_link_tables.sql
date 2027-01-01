DROP MATERIALIZED VIEW IF EXISTS "public"."network_top_ten";--> statement-breakpoint
DROP TABLE IF EXISTS "link_post_denormalized";--> statement-breakpoint
-- Prod only (made by hand, not in any earlier migration): daily partitions
-- named link_post_denormalized_temp_pYYYYMMDD. Attached ones went with the
-- table above; drop any detached leftovers before "link" and "post_type",
-- which they may still reference.
DO $$
DECLARE t text;
BEGIN
  FOR t IN SELECT relname FROM pg_class
    WHERE relkind IN ('r', 'p') AND relname LIKE 'link\_post\_denormalized\_temp%'
  LOOP
    EXECUTE format('DROP TABLE IF EXISTS %I', t);
  END LOOP;
END $$;--> statement-breakpoint
DROP TABLE IF EXISTS "link";--> statement-breakpoint
DROP TYPE IF EXISTS "public"."post_type";--> statement-breakpoint
-- The functions the /api/maintain-partitions cron job called.
DROP FUNCTION IF EXISTS maintain_partitions();--> statement-breakpoint
DROP FUNCTION IF EXISTS create_partition_for_date(timestamp);
