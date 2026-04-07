import React, { useState, useEffect } from 'react';
import { Mail, Bell, Shield, Users, CreditCard, TrendingUp, Calendar, Megaphone, Check, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';

interface EmailPreference {
  marketing_emails: boolean;
  product_updates: boolean;
  security_alerts: boolean;
  team_invitations: boolean;
  payment_receipts: boolean;
  usage_alerts: boolean;
  weekly_digest: boolean;
  broadcast_announcements: boolean;
}

const preferenceConfig = [
  {
    key: 'marketing_emails' as keyof EmailPreference,
    icon: Mail,
    title: 'Marketing Emails',
    description: 'Promotional content, tips, and special offers',
    required: false,
  },
  {
    key: 'product_updates' as keyof EmailPreference,
    icon: Bell,
    title: 'Product Updates',
    description: 'New features, improvements, and product announcements',
    required: false,
  },
  {
    key: 'security_alerts' as keyof EmailPreference,
    icon: Shield,
    title: 'Security Alerts',
    description: 'Important security notifications and account activity',
    required: true,
  },
  {
    key: 'team_invitations' as keyof EmailPreference,
    icon: Users,
    title: 'Team Invitations',
    description: 'Invitations to join organizations and teams',
    required: false,
  },
  {
    key: 'payment_receipts' as keyof EmailPreference,
    icon: CreditCard,
    title: 'Payment Receipts',
    description: 'Billing receipts and payment confirmations',
    required: false,
  },
  {
    key: 'usage_alerts' as keyof EmailPreference,
    icon: TrendingUp,
    title: 'Usage Alerts',
    description: 'Notifications when approaching usage limits',
    required: false,
  },
  {
    key: 'weekly_digest' as keyof EmailPreference,
    icon: Calendar,
    title: 'Weekly Digest',
    description: 'Weekly summary of your activity and statistics',
    required: false,
  },
  {
    key: 'broadcast_announcements' as keyof EmailPreference,
    icon: Megaphone,
    title: 'Announcements',
    description: 'Important company-wide announcements',
    required: false,
  },
];

export function EmailPreferences() {
  const { user } = useAuth();
  const [preferences, setPreferences] = useState<EmailPreference | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    loadPreferences();
  }, [user]);

  const loadPreferences = async () => {
    if (!user) return;

    try {
      const { data, error } = await supabase
        .from('user_email_preferences')
        .select('*')
        .eq('user_id', user.id)
        .maybeSingle();

      if (error) throw error;

      if (data) {
        setPreferences({
          marketing_emails: data.marketing_emails,
          product_updates: data.product_updates,
          security_alerts: data.security_alerts,
          team_invitations: data.team_invitations,
          payment_receipts: data.payment_receipts,
          usage_alerts: data.usage_alerts,
          weekly_digest: data.weekly_digest,
          broadcast_announcements: data.broadcast_announcements,
        });
      }
    } catch (error) {
      console.error('Error loading preferences:', error);
      setMessage({ type: 'error', text: 'Failed to load email preferences' });
    } finally {
      setLoading(false);
    }
  };

  const updatePreference = async (key: keyof EmailPreference, value: boolean) => {
    if (!user || !preferences) return;

    const config = preferenceConfig.find(p => p.key === key);
    if (config?.required && !value) {
      setMessage({ type: 'error', text: 'This preference cannot be disabled for security reasons' });
      return;
    }

    setSaving(true);
    setMessage(null);

    try {
      const updatedPreferences = { ...preferences, [key]: value };

      const { error } = await supabase
        .from('user_email_preferences')
        .update({ [key]: value })
        .eq('user_id', user.id);

      if (error) throw error;

      setPreferences(updatedPreferences);
      setMessage({ type: 'success', text: 'Preferences updated successfully' });
      setTimeout(() => setMessage(null), 3000);
    } catch (error) {
      console.error('Error updating preferences:', error);
      setMessage({ type: 'error', text: 'Failed to update preferences' });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!preferences) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-4">
        <p className="text-red-800">Failed to load email preferences. Please try again later.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-gray-900">Email Preferences</h2>
        <p className="mt-1 text-sm text-gray-600">
          Manage which emails you receive from us. You can update these preferences at any time.
        </p>
      </div>

      {message && (
        <div
          className={`rounded-lg p-4 ${
            message.type === 'success'
              ? 'bg-green-50 border border-green-200'
              : 'bg-red-50 border border-red-200'
          }`}
        >
          <div className="flex items-center gap-3">
            {message.type === 'success' ? (
              <Check className="w-5 h-5 text-green-600" />
            ) : (
              <X className="w-5 h-5 text-red-600" />
            )}
            <p
              className={`text-sm font-medium ${
                message.type === 'success' ? 'text-green-800' : 'text-red-800'
              }`}
            >
              {message.text}
            </p>
          </div>
        </div>
      )}

      <div className="bg-white rounded-lg border border-gray-200 divide-y divide-gray-200">
        {preferenceConfig.map((config) => {
          const Icon = config.icon;
          const isEnabled = preferences[config.key];

          return (
            <div key={config.key} className="p-6">
              <div className="flex items-start justify-between">
                <div className="flex items-start gap-4 flex-1">
                  <div className="flex-shrink-0">
                    <div className="w-10 h-10 rounded-lg bg-blue-50 flex items-center justify-center">
                      <Icon className="w-5 h-5 text-blue-600" />
                    </div>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-semibold text-gray-900">
                        {config.title}
                      </h3>
                      {config.required && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-red-100 text-red-800">
                          Required
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-sm text-gray-600">{config.description}</p>
                  </div>
                </div>

                <button
                  onClick={() => updatePreference(config.key, !isEnabled)}
                  disabled={saving || config.required}
                  className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-blue-600 focus:ring-offset-2 ${
                    config.required
                      ? 'opacity-50 cursor-not-allowed'
                      : saving
                      ? 'opacity-50 cursor-wait'
                      : ''
                  } ${
                    isEnabled ? 'bg-blue-600' : 'bg-gray-200'
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                      isEnabled ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <div className="flex gap-3">
          <Shield className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
          <div>
            <h4 className="text-sm font-semibold text-blue-900">About Email Preferences</h4>
            <p className="mt-1 text-sm text-blue-700">
              Some emails, like security alerts, cannot be disabled to protect your account.
              You'll always receive critical notifications about your account security and
              important service updates.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
