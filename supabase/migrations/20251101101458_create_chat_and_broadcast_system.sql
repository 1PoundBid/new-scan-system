/*
  # Chat and Broadcast System Schema

  ## Overview
  This migration creates the infrastructure for real-time communication between warehouse staff
  and broadcast announcements for urgent notifications.

  ## New Tables

  ### 1. chat_rooms
  Stores different chat channels for warehouse communication
    - `id` (uuid, primary key)
    - `name` (text) - Room name (e.g., "Scanning Floor", "Management")
    - `type` (text) - Room type: 'general', 'department', 'private'
    - `created_at` (timestamptz)
    - `created_by` (text) - Username who created the room

  ### 2. chat_messages
  Stores all messages sent in chat rooms
    - `id` (uuid, primary key)
    - `room_id` (uuid, foreign key to chat_rooms)
    - `user_name` (text) - Name of the user who sent the message
    - `message_text` (text) - The message content
    - `timestamp` (timestamptz) - When message was sent
    - `is_read` (boolean) - Whether message has been read
    - `created_at` (timestamptz)

  ### 3. chat_participants
  Tracks who is in which chat rooms and their online status
    - `id` (uuid, primary key)
    - `room_id` (uuid, foreign key to chat_rooms)
    - `user_name` (text) - Participant username
    - `last_seen` (timestamptz) - Last activity timestamp
    - `is_online` (boolean) - Current online status
    - `joined_at` (timestamptz)

  ### 4. broadcast_announcements
  Stores warehouse-wide broadcast announcements
    - `id` (uuid, primary key)
    - `title` (text) - Announcement headline
    - `message` (text) - Announcement details
    - `priority` (text) - Priority level: 'info', 'warning', 'urgent', 'critical'
    - `created_by` (text) - Username who created announcement
    - `created_at` (timestamptz)
    - `expires_at` (timestamptz) - When announcement should disappear
    - `is_active` (boolean) - Whether announcement is currently shown

  ### 5. announcement_receipts
  Tracks which users have seen each announcement
    - `id` (uuid, primary key)
    - `announcement_id` (uuid, foreign key to broadcast_announcements)
    - `user_name` (text) - User who read the announcement
    - `read_at` (timestamptz)

  ## Security
  - Enable RLS on all tables
  - Add public access policies for warehouse staff use
  - All tables support real-time subscriptions

  ## Important Notes
  - Messages are kept for 30 days then archived
  - Online status updated via periodic heartbeat
  - Broadcast announcements auto-expire based on expires_at
*/

-- Create chat_rooms table
CREATE TABLE IF NOT EXISTS chat_rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  type text NOT NULL DEFAULT 'general' CHECK (type IN ('general', 'department', 'private')),
  created_by text NOT NULL,
  created_at timestamptz DEFAULT now()
);

-- Create chat_messages table
CREATE TABLE IF NOT EXISTS chat_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL REFERENCES chat_rooms(id) ON DELETE CASCADE,
  user_name text NOT NULL,
  message_text text NOT NULL,
  timestamp timestamptz DEFAULT now(),
  is_read boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);

-- Create chat_participants table
CREATE TABLE IF NOT EXISTS chat_participants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL REFERENCES chat_rooms(id) ON DELETE CASCADE,
  user_name text NOT NULL,
  last_seen timestamptz DEFAULT now(),
  is_online boolean DEFAULT false,
  joined_at timestamptz DEFAULT now(),
  UNIQUE(room_id, user_name)
);

-- Create broadcast_announcements table
CREATE TABLE IF NOT EXISTS broadcast_announcements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  message text NOT NULL,
  priority text NOT NULL DEFAULT 'info' CHECK (priority IN ('info', 'warning', 'urgent', 'critical')),
  created_by text NOT NULL,
  created_at timestamptz DEFAULT now(),
  expires_at timestamptz NOT NULL,
  is_active boolean DEFAULT true
);

-- Create announcement_receipts table
CREATE TABLE IF NOT EXISTS announcement_receipts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  announcement_id uuid NOT NULL REFERENCES broadcast_announcements(id) ON DELETE CASCADE,
  user_name text NOT NULL,
  read_at timestamptz DEFAULT now(),
  UNIQUE(announcement_id, user_name)
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_chat_messages_room_id ON chat_messages(room_id);
CREATE INDEX IF NOT EXISTS idx_chat_messages_timestamp ON chat_messages(timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_chat_participants_room_id ON chat_participants(room_id);
CREATE INDEX IF NOT EXISTS idx_chat_participants_online ON chat_participants(is_online);
CREATE INDEX IF NOT EXISTS idx_broadcast_active ON broadcast_announcements(is_active);
CREATE INDEX IF NOT EXISTS idx_broadcast_expires ON broadcast_announcements(expires_at);
CREATE INDEX IF NOT EXISTS idx_announcement_receipts_announcement ON announcement_receipts(announcement_id);

-- Enable RLS
ALTER TABLE chat_rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE broadcast_announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE announcement_receipts ENABLE ROW LEVEL SECURITY;

-- Public access policies for chat_rooms
CREATE POLICY "Public can view chat rooms"
  ON chat_rooms FOR SELECT
  TO public
  USING (true);

CREATE POLICY "Public can insert chat rooms"
  ON chat_rooms FOR INSERT
  TO public
  WITH CHECK (true);

-- Public access policies for chat_messages
CREATE POLICY "Public can view messages"
  ON chat_messages FOR SELECT
  TO public
  USING (true);

CREATE POLICY "Public can insert messages"
  ON chat_messages FOR INSERT
  TO public
  WITH CHECK (true);

CREATE POLICY "Public can update messages"
  ON chat_messages FOR UPDATE
  TO public
  USING (true)
  WITH CHECK (true);

-- Public access policies for chat_participants
CREATE POLICY "Public can view participants"
  ON chat_participants FOR SELECT
  TO public
  USING (true);

CREATE POLICY "Public can insert participants"
  ON chat_participants FOR INSERT
  TO public
  WITH CHECK (true);

CREATE POLICY "Public can update participants"
  ON chat_participants FOR UPDATE
  TO public
  USING (true)
  WITH CHECK (true);

-- Public access policies for broadcast_announcements
CREATE POLICY "Public can view announcements"
  ON broadcast_announcements FOR SELECT
  TO public
  USING (true);

CREATE POLICY "Public can insert announcements"
  ON broadcast_announcements FOR INSERT
  TO public
  WITH CHECK (true);

CREATE POLICY "Public can update announcements"
  ON broadcast_announcements FOR UPDATE
  TO public
  USING (true)
  WITH CHECK (true);

-- Public access policies for announcement_receipts
CREATE POLICY "Public can view receipts"
  ON announcement_receipts FOR SELECT
  TO public
  USING (true);

CREATE POLICY "Public can insert receipts"
  ON announcement_receipts FOR INSERT
  TO public
  WITH CHECK (true);

-- Insert default chat rooms
INSERT INTO chat_rooms (name, type, created_by)
VALUES 
  ('General Chat', 'general', 'system'),
  ('Scanning Floor', 'department', 'system'),
  ('Management', 'department', 'system')
ON CONFLICT DO NOTHING;