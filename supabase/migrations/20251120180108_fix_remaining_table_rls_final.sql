/*
  # Fix Remaining Table RLS Policies (Final)

  1. Solution
    - Add policies based on actual table structures
    - Tables WITH org_id: broadcast_announcements, support_conversations, organization_invitations, subscription_events, subscription_cancellation_feedback
    - Tables WITHOUT org_id: support_messages (links via conversation), chatbot tables (global)
*/

-- =============================================================================
-- BROADCAST_ANNOUNCEMENTS TABLE (has org_id)
-- =============================================================================

DROP POLICY IF EXISTS "Service role full access" ON broadcast_announcements;
DROP POLICY IF EXISTS "Org members can view broadcast_announcements" ON broadcast_announcements;
DROP POLICY IF EXISTS "Org members can manage broadcast_announcements" ON broadcast_announcements;

CREATE POLICY "Service role full access" ON broadcast_announcements FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE POLICY "Org members can view broadcast_announcements" ON broadcast_announcements FOR SELECT TO authenticated
USING (org_id IN (SELECT org_id FROM organization_members WHERE user_id = auth.uid()));

CREATE POLICY "Org members can manage broadcast_announcements" ON broadcast_announcements FOR ALL TO authenticated
USING (org_id IN (SELECT org_id FROM organization_members WHERE user_id = auth.uid()))
WITH CHECK (org_id IN (SELECT org_id FROM organization_members WHERE user_id = auth.uid()));

-- =============================================================================
-- SUPPORT_CONVERSATIONS TABLE (has org_id)
-- =============================================================================

DROP POLICY IF EXISTS "Service role full access" ON support_conversations;
DROP POLICY IF EXISTS "Org members can view support_conversations" ON support_conversations;
DROP POLICY IF EXISTS "Org members can manage support_conversations" ON support_conversations;

CREATE POLICY "Service role full access" ON support_conversations FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE POLICY "Org members can view support_conversations" ON support_conversations FOR SELECT TO authenticated
USING (org_id IN (SELECT org_id FROM organization_members WHERE user_id = auth.uid()));

CREATE POLICY "Org members can manage support_conversations" ON support_conversations FOR ALL TO authenticated
USING (org_id IN (SELECT org_id FROM organization_members WHERE user_id = auth.uid()))
WITH CHECK (org_id IN (SELECT org_id FROM organization_members WHERE user_id = auth.uid()));

-- =============================================================================
-- SUPPORT_MESSAGES TABLE (NO org_id - links via conversation_id)
-- =============================================================================

DROP POLICY IF EXISTS "Service role full access" ON support_messages;
DROP POLICY IF EXISTS "Org members can view support_messages" ON support_messages;
DROP POLICY IF EXISTS "Org members can insert support_messages" ON support_messages;

CREATE POLICY "Service role full access" ON support_messages FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE POLICY "Org members can view support_messages" ON support_messages FOR SELECT TO authenticated
USING (
  conversation_id IN (
    SELECT id FROM support_conversations 
    WHERE org_id IN (SELECT org_id FROM organization_members WHERE user_id = auth.uid())
  )
);

CREATE POLICY "Org members can insert support_messages" ON support_messages FOR INSERT TO authenticated
WITH CHECK (
  conversation_id IN (
    SELECT id FROM support_conversations 
    WHERE org_id IN (SELECT org_id FROM organization_members WHERE user_id = auth.uid())
  )
);

-- =============================================================================
-- ORGANIZATION_INVITATIONS TABLE (has org_id)
-- =============================================================================

DROP POLICY IF EXISTS "Service role full access" ON organization_invitations;
DROP POLICY IF EXISTS "Org owners can manage invitations" ON organization_invitations;
DROP POLICY IF EXISTS "Users can view invitations sent to them" ON organization_invitations;

CREATE POLICY "Service role full access" ON organization_invitations FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE POLICY "Org owners can manage invitations" ON organization_invitations FOR ALL TO authenticated
USING (org_id IN (SELECT org_id FROM organization_members WHERE user_id = auth.uid() AND role = 'owner'))
WITH CHECK (org_id IN (SELECT org_id FROM organization_members WHERE user_id = auth.uid() AND role = 'owner'));

CREATE POLICY "Users can view invitations sent to them" ON organization_invitations FOR SELECT TO authenticated
USING (email = (SELECT email FROM auth.users WHERE id = auth.uid()));

-- =============================================================================
-- SUBSCRIPTION_EVENTS TABLE (has org_id)
-- =============================================================================

DROP POLICY IF EXISTS "Service role full access" ON subscription_events;
DROP POLICY IF EXISTS "Org members can view subscription_events" ON subscription_events;

CREATE POLICY "Service role full access" ON subscription_events FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE POLICY "Org members can view subscription_events" ON subscription_events FOR SELECT TO authenticated
USING (org_id IN (SELECT org_id FROM organization_members WHERE user_id = auth.uid()));

-- =============================================================================
-- SUBSCRIPTION_CANCELLATION_FEEDBACK TABLE (has org_id)
-- =============================================================================

DROP POLICY IF EXISTS "Service role full access" ON subscription_cancellation_feedback;
DROP POLICY IF EXISTS "Org members can manage subscription_cancellation_feedback" ON subscription_cancellation_feedback;

CREATE POLICY "Service role full access" ON subscription_cancellation_feedback FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE POLICY "Org members can manage subscription_cancellation_feedback" ON subscription_cancellation_feedback FOR ALL TO authenticated
USING (org_id IN (SELECT org_id FROM organization_members WHERE user_id = auth.uid()))
WITH CHECK (org_id IN (SELECT org_id FROM organization_members WHERE user_id = auth.uid()));

-- =============================================================================
-- HELP_TIP_ANALYTICS TABLE (has org_id)
-- =============================================================================

DROP POLICY IF EXISTS "Service role full access" ON help_tip_analytics;
DROP POLICY IF EXISTS "Org members can manage help_tip_analytics" ON help_tip_analytics;

CREATE POLICY "Service role full access" ON help_tip_analytics FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE POLICY "Org members can manage help_tip_analytics" ON help_tip_analytics FOR ALL TO authenticated
USING (org_id IN (SELECT org_id FROM organization_members WHERE user_id = auth.uid()))
WITH CHECK (org_id IN (SELECT org_id FROM organization_members WHERE user_id = auth.uid()));

-- =============================================================================
-- HELP_TIPS TABLE (NO org_id - global config)
-- =============================================================================

DROP POLICY IF EXISTS "Service role full access" ON help_tips;
DROP POLICY IF EXISTS "Everyone can view help_tips" ON help_tips;

CREATE POLICY "Service role full access" ON help_tips FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE POLICY "Everyone can view help_tips" ON help_tips FOR SELECT TO authenticated
USING (true);

-- =============================================================================
-- STRIPE_INVOICES TABLE (has org_id)
-- =============================================================================

DROP POLICY IF EXISTS "Service role full access" ON stripe_invoices;
DROP POLICY IF EXISTS "Org members can view stripe_invoices" ON stripe_invoices;

CREATE POLICY "Service role full access" ON stripe_invoices FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE POLICY "Org members can view stripe_invoices" ON stripe_invoices FOR SELECT TO authenticated
USING (org_id IN (SELECT org_id FROM organization_members WHERE user_id = auth.uid()));

-- =============================================================================
-- STRIPE_PAYMENT_METHODS TABLE (has org_id)
-- =============================================================================

DROP POLICY IF EXISTS "Service role full access" ON stripe_payment_methods;
DROP POLICY IF EXISTS "Org members can view stripe_payment_methods" ON stripe_payment_methods;

CREATE POLICY "Service role full access" ON stripe_payment_methods FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE POLICY "Org members can view stripe_payment_methods" ON stripe_payment_methods FOR SELECT TO authenticated
USING (org_id IN (SELECT org_id FROM organization_members WHERE user_id = auth.uid()));

-- =============================================================================
-- ADMIN_AUDIT_LOG TABLE (NO org_id - admin only)
-- =============================================================================

DROP POLICY IF EXISTS "Service role full access" ON admin_audit_log;
DROP POLICY IF EXISTS "Super admins can view admin_audit_log" ON admin_audit_log;

CREATE POLICY "Service role full access" ON admin_audit_log FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE POLICY "Super admins can view admin_audit_log" ON admin_audit_log FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM user_profiles 
    WHERE user_id = auth.uid() AND is_super_admin = true
  )
);

-- =============================================================================
-- CHATBOT TABLES (NO org_id - global config)
-- =============================================================================

DROP POLICY IF EXISTS "Service role full access" ON chatbot_settings;
DROP POLICY IF EXISTS "Everyone can manage chatbot_settings" ON chatbot_settings;

CREATE POLICY "Service role full access" ON chatbot_settings FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE POLICY "Everyone can manage chatbot_settings" ON chatbot_settings FOR ALL TO authenticated
USING (true)
WITH CHECK (true);

DROP POLICY IF EXISTS "Service role full access" ON chatbot_knowledge_base;
DROP POLICY IF EXISTS "Everyone can manage chatbot_knowledge_base" ON chatbot_knowledge_base;

CREATE POLICY "Service role full access" ON chatbot_knowledge_base FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE POLICY "Everyone can manage chatbot_knowledge_base" ON chatbot_knowledge_base FOR ALL TO authenticated
USING (true)
WITH CHECK (true);

DROP POLICY IF EXISTS "Service role full access" ON chatbot_analytics;
DROP POLICY IF EXISTS "Everyone can view chatbot_analytics" ON chatbot_analytics;

CREATE POLICY "Service role full access" ON chatbot_analytics FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE POLICY "Everyone can view chatbot_analytics" ON chatbot_analytics FOR SELECT TO authenticated
USING (true);
