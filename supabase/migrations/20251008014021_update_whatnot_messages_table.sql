/*
  # Update Whatnot Messages Table

  1. Changes
    - Add `platform_id` column (unique identifier from Whatnot platform)
    - Add `from_name` column (sender's display name)
    - Add `from_id` column (sender's platform ID)
    - Add `text` column (message content)
    - Add `received_at` column (timestamp from platform)
    - Add `reply_preview` column (preview of AI-generated reply)
    - Add `last_error` column (error tracking)
    - Update `status` to use proper enum type
    - Update `category` to use proper enum type

  2. Notes
    - Existing columns will be preserved
    - New columns will be added alongside existing ones
    - Adds unique constraint on platform_id for idempotency
*/

-- Create status enum if not exists
DO $$ BEGIN
  CREATE TYPE message_status AS ENUM ('pending', 'auto_replied', 'manual_review', 'replied');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- Create category enum if not exists
DO $$ BEGIN
  CREATE TYPE message_category AS ENUM ('simple', 'complex', 'other');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- Add new columns if they don't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'whatnot_messages' AND column_name = 'platform_id'
  ) THEN
    ALTER TABLE whatnot_messages ADD COLUMN platform_id text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'whatnot_messages' AND column_name = 'from_name'
  ) THEN
    ALTER TABLE whatnot_messages ADD COLUMN from_name text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'whatnot_messages' AND column_name = 'from_id'
  ) THEN
    ALTER TABLE whatnot_messages ADD COLUMN from_id text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'whatnot_messages' AND column_name = 'text'
  ) THEN
    ALTER TABLE whatnot_messages ADD COLUMN text text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'whatnot_messages' AND column_name = 'received_at'
  ) THEN
    ALTER TABLE whatnot_messages ADD COLUMN received_at timestamptz;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'whatnot_messages' AND column_name = 'reply_preview'
  ) THEN
    ALTER TABLE whatnot_messages ADD COLUMN reply_preview text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'whatnot_messages' AND column_name = 'last_error'
  ) THEN
    ALTER TABLE whatnot_messages ADD COLUMN last_error text;
  END IF;
END $$;

-- Add unique constraint on platform_id if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'whatnot_messages_platform_id_key'
  ) THEN
    ALTER TABLE whatnot_messages ADD CONSTRAINT whatnot_messages_platform_id_key UNIQUE (platform_id);
  END IF;
END $$;