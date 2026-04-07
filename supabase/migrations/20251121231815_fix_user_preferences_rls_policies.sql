/*
  # Fix user_preferences RLS Policies
  
  ## Problem
  - user_preferences table has RLS enabled but missing INSERT/UPDATE policies
  - Users cannot create or update their preferences
  - Policies were lost during schema migrations
  
  ## Solution
  - Drop any existing policies to start clean
  - Create comprehensive policies for SELECT, INSERT, UPDATE
  - Allow users to manage only their own preferences
  - Add service role access for system operations
  
  ## Security
  - Users can only access their own preferences (WHERE user_id = auth.uid())
  - Service role has full access for automated operations
  - No cross-user data leakage possible
*/

-- Drop existing policies (if any) to start clean
DROP POLICY IF EXISTS "Users can read own preferences" ON user_preferences;
DROP POLICY IF EXISTS "Users can insert own preferences" ON user_preferences;
DROP POLICY IF EXISTS "Users can update own preferences" ON user_preferences;
DROP POLICY IF EXISTS "Service role full access" ON user_preferences;

-- Service role needs full access for system operations
CREATE POLICY "Service role full access" 
  ON user_preferences FOR ALL 
  TO service_role 
  USING (true) 
  WITH CHECK (true);

-- Users can read their own preferences
CREATE POLICY "Users can read own preferences"
  ON user_preferences FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Users can insert their own preferences (on first login/signup)
CREATE POLICY "Users can insert own preferences"
  ON user_preferences FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Users can update their own preferences
CREATE POLICY "Users can update own preferences"
  ON user_preferences FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
