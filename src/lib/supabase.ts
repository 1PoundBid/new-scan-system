import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export interface Order {
  id: string;
  user_id: string;
  customer_number: number;
  box_size: string;
  tray_location: string;
  tracking_number?: string;
  whatnot_order_id?: string;
  status: 'pending' | 'in_tray' | 'ready_to_box' | 'packing' | 'complete';
  created_at: string;
  completed_at?: string;
}

export interface Item {
  id: string;
  order_id: string;
  item_number: string;
  whatnot_order_id?: string;
  sequential_number?: number | null;
  is_giveaway?: boolean;
  box_size_category?: string | null;
  item_type?: 'auction' | 'buy_it_now';
  original_description?: string | null;
  generated_code?: boolean;
  status: 'pending' | 'in_tray' | 'packed' | 'on_floor';
  condition?: string;
  location?: string | null;
  notes?: string | null;
  scanned_to_tray_at?: string | null;
  scanned_to_box_at?: string | null;
  is_floor_item: boolean;
  last_moved_at?: string | null;
  last_modified_by?: string | null;
  created_at: string;
}

export interface ScanLog {
  id: string;
  item_id?: string;
  order_id?: string;
  scan_type: 'to_tray' | 'to_box';
  result: 'success' | 'duplicate' | 'wrong_customer' | 'not_found';
  scanned_at: string;
  items?: Item;
  orders?: Order;
}

export interface Box {
  id: string;
  box_number: string;
  status: 'open' | 'closed';
  created_at: string;
  closed_at?: string;
}

export interface Organization {
  id: string;
  name: string;
  slug: string;
  industry?: string;
  company_size?: string;
  owner_id?: string;
  created_at: string;
  updated_at: string;
  is_legacy: boolean;
}

export type OrganizationRole = 'owner' | 'admin' | 'member' | 'viewer';
export type MemberStatus = 'invited' | 'active' | 'suspended';

export interface OrganizationMember {
  id: string;
  org_id: string;
  user_id: string;
  role: OrganizationRole;
  invited_by?: string;
  invited_at: string;
  joined_at?: string;
  status: MemberStatus;
}

export interface OrganizationInvitation {
  id: string;
  org_id: string;
  email: string;
  role: OrganizationRole;
  invited_by?: string;
  token: string;
  expires_at: string;
  accepted_at?: string;
  created_at: string;
}

export interface SubscriptionPlan {
  id: string;
  name: string;
  slug: string;
  description: string;
  price_monthly: number;
  price_yearly: number;
  is_active: boolean;
  sort_order: number;
  features: string[];
  limits: {
    orders_per_month: number;
    users: number;
    data_retention_days: number;
    api_calls_per_day: number;
  };
  created_at: string;
  updated_at: string;
}

export type SubscriptionStatus = 'active' | 'canceled' | 'past_due' | 'trialing' | 'incomplete';
export type BillingCycle = 'monthly' | 'yearly';

export interface OrganizationSubscription {
  id: string;
  org_id: string;
  plan_id: string;
  status: SubscriptionStatus;
  billing_cycle: BillingCycle;
  current_period_start: string;
  current_period_end: string;
  cancel_at_period_end: boolean;
  canceled_at?: string;
  trial_start?: string;
  trial_end?: string;
  stripe_customer_id?: string;
  stripe_subscription_id?: string;
  created_at: string;
  updated_at: string;
}

export interface UsageTracking {
  id: string;
  org_id: string;
  metric_name: string;
  metric_value: number;
  period_start: string;
  period_end: string;
  created_at: string;
  updated_at: string;
}

export interface SubscriptionWithPlan extends OrganizationSubscription {
  plan?: SubscriptionPlan;
}
