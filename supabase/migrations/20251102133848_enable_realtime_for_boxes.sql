/*
  # Enable Realtime for Boxes Table

  1. Changes
    - Enable realtime replication for boxes table

  2. Purpose
    - Allows real-time updates when boxes are created, updated, or deleted
    - Enables instant synchronization between desktop and mobile dashboards
*/

-- Enable realtime for boxes table if it exists
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'boxes'
  ) THEN
    -- Check if already in publication
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND tablename = 'boxes'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE boxes;
    END IF;
  END IF;
END $$;
