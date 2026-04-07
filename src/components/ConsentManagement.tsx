import { useState, useEffect } from 'react';
import { Shield, Check, X, Settings } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { useOrganization } from '../contexts/OrganizationContext';

interface ConsentPreferences {
  marketing_emails: boolean;
  product_updates: boolean;
  usage_analytics: boolean;
  performance_monitoring: boolean;
  third_party_integrations: boolean;
  data_sharing_partners: boolean;
  updated_at: string;
}

export default function ConsentManagement() {
  const { user } = useAuth();
  const { organization } = useOrganization();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [preferences, setPreferences] = useState<ConsentPreferences>({
    marketing_emails: false,
    product_updates: true,
    usage_analytics: true,
    performance_monitoring: true,
    third_party_integrations: false,
    data_sharing_partners: false,
    updated_at: new Date().toISOString(),
  });

  useEffect(() => {
    loadPreferences();
  }, [user]);

  const loadPreferences = async () => {
    if (!user) return;

    try {
      const { data, error } = await supabase
        .from('user_consent_preferences')
        .select('*')
        .eq('user_id', user.id)
        .maybeSingle();

      if (error && error.code !== 'PGRST116') {
        console.error('Error loading consent preferences:', error);
      }

      if (data) {
        setPreferences({
          marketing_emails: data.marketing_emails,
          product_updates: data.product_updates,
          usage_analytics: data.usage_analytics,
          performance_monitoring: data.performance_monitoring,
          third_party_integrations: data.third_party_integrations,
          data_sharing_partners: data.data_sharing_partners,
          updated_at: data.updated_at,
        });
      }
    } catch (err) {
      console.error('Error loading preferences:', err);
    } finally {
      setLoading(false);
    }
  };

  const togglePreference = (key: keyof ConsentPreferences) => {
    if (key === 'updated_at') return;
    setPreferences(prev => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const savePreferences = async () => {
    if (!user || !organization) return;

    setSaving(true);
    setMessage(null);

    try {
      const { error } = await supabase
        .from('user_consent_preferences')
        .upsert({
          user_id: user.id,
          org_id: organization.id,
          marketing_emails: preferences.marketing_emails,
          product_updates: preferences.product_updates,
          usage_analytics: preferences.usage_analytics,
          performance_monitoring: preferences.performance_monitoring,
          third_party_integrations: preferences.third_party_integrations,
          data_sharing_partners: preferences.data_sharing_partners,
          updated_at: new Date().toISOString(),
        }, {
          onConflict: 'user_id'
        });

      if (error) throw error;

      setMessage('Your consent preferences have been saved successfully.');

      setTimeout(() => setMessage(null), 3000);
    } catch (err) {
      console.error('Error saving preferences:', err);
      setMessage('Failed to save preferences. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const acceptAll = () => {
    setPreferences({
      marketing_emails: true,
      product_updates: true,
      usage_analytics: true,
      performance_monitoring: true,
      third_party_integrations: true,
      data_sharing_partners: true,
      updated_at: new Date().toISOString(),
    });
  };

  const rejectAll = () => {
    setPreferences({
      marketing_emails: false,
      product_updates: true,
      usage_analytics: false,
      performance_monitoring: false,
      third_party_integrations: false,
      data_sharing_partners: false,
      updated_at: new Date().toISOString(),
    });
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto">
        <div className="bg-white rounded-lg shadow-sm p-8">
          <div className="flex items-center justify-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto">
      <div className="bg-white rounded-lg shadow-sm p-8">
        <div className="flex items-center gap-3 mb-6">
          <Shield className="w-8 h-8 text-blue-600" />
          <div>
            <h2 className="text-2xl font-bold text-gray-900">Consent Management</h2>
            <p className="text-sm text-gray-600">Control how we process your data</p>
          </div>
        </div>

        {message && (
          <div className="mb-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
            <p className="text-blue-900">{message}</p>
          </div>
        )}

        <div className="mb-6 bg-gray-50 border border-gray-200 rounded-lg p-4">
          <p className="text-sm text-gray-700">
            We respect your privacy and give you control over how we use your data. You can withdraw consent at any time.
            Essential features may require certain data processing to function properly.
          </p>
        </div>

        <div className="space-y-4 mb-8">
          <ConsentItem
            title="Marketing Emails"
            description="Receive promotional emails about new features, special offers, and company news."
            enabled={preferences.marketing_emails}
            optional={true}
            onToggle={() => togglePreference('marketing_emails')}
          />

          <ConsentItem
            title="Product Updates"
            description="Receive important service updates, feature announcements, and maintenance notifications."
            enabled={preferences.product_updates}
            optional={false}
            onToggle={() => togglePreference('product_updates')}
            note="Recommended to stay informed about service changes"
          />

          <ConsentItem
            title="Usage Analytics"
            description="Allow us to collect anonymized usage data to improve features and user experience."
            enabled={preferences.usage_analytics}
            optional={true}
            onToggle={() => togglePreference('usage_analytics')}
          />

          <ConsentItem
            title="Performance Monitoring"
            description="Enable performance tracking to help us identify and fix issues, optimize loading times, and improve reliability."
            enabled={preferences.performance_monitoring}
            optional={true}
            onToggle={() => togglePreference('performance_monitoring')}
          />

          <ConsentItem
            title="Third-Party Integrations"
            description="Allow data sharing with integrated services like Whatnot, Stripe, and other platforms you connect."
            enabled={preferences.third_party_integrations}
            optional={true}
            onToggle={() => togglePreference('third_party_integrations')}
            note="Required for integrations to function"
          />

          <ConsentItem
            title="Data Sharing with Partners"
            description="Allow sharing anonymized, aggregated data with trusted partners for research and industry insights."
            enabled={preferences.data_sharing_partners}
            optional={true}
            onToggle={() => togglePreference('data_sharing_partners')}
          />
        </div>

        <div className="border-t pt-6">
          <div className="flex flex-wrap gap-3">
            <button
              onClick={savePreferences}
              disabled={saving}
              className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold transition-colors disabled:opacity-50 flex items-center gap-2"
            >
              <Check className="w-4 h-4" />
              {saving ? 'Saving...' : 'Save Preferences'}
            </button>

            <button
              onClick={acceptAll}
              className="px-6 py-2.5 bg-green-600 hover:bg-green-700 text-white rounded-lg font-semibold transition-colors"
            >
              Accept All
            </button>

            <button
              onClick={rejectAll}
              className="px-6 py-2.5 bg-gray-200 hover:bg-gray-300 text-gray-900 rounded-lg font-semibold transition-colors"
            >
              Minimal Consent
            </button>
          </div>

          {preferences.updated_at && (
            <p className="text-sm text-gray-500 mt-4">
              Last updated: {new Date(preferences.updated_at).toLocaleDateString()} at{' '}
              {new Date(preferences.updated_at).toLocaleTimeString()}
            </p>
          )}
        </div>

        <div className="mt-8 border-t pt-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-3">Your Rights</h3>
          <div className="space-y-2 text-sm text-gray-700">
            <p>
              • <strong>Right to Withdraw:</strong> You can change or withdraw consent at any time
            </p>
            <p>
              • <strong>Right to Access:</strong> Request a copy of your data processing records
            </p>
            <p>
              • <strong>Right to Object:</strong> Object to specific types of data processing
            </p>
            <p>
              • <strong>Right to Complain:</strong> Lodge a complaint with your data protection authority
            </p>
          </div>
          <p className="text-sm text-gray-600 mt-4">
            For more information, see our{' '}
            <a href="/privacy" className="text-blue-600 hover:text-blue-700 underline">
              Privacy Policy
            </a>
            .
          </p>
        </div>
      </div>
    </div>
  );
}

interface ConsentItemProps {
  title: string;
  description: string;
  enabled: boolean;
  optional: boolean;
  onToggle: () => void;
  note?: string;
}

function ConsentItem({ title, description, enabled, optional, onToggle, note }: ConsentItemProps) {
  return (
    <div className="border border-gray-200 rounded-lg p-4 hover:border-gray-300 transition-colors">
      <div className="flex items-start justify-between">
        <div className="flex-1 pr-4">
          <div className="flex items-center gap-2 mb-2">
            <h4 className="font-semibold text-gray-900">{title}</h4>
            {!optional && (
              <span className="text-xs px-2 py-0.5 bg-blue-100 text-blue-700 rounded-full font-medium">
                Recommended
              </span>
            )}
          </div>
          <p className="text-sm text-gray-600 mb-2">{description}</p>
          {note && (
            <p className="text-xs text-gray-500 italic">{note}</p>
          )}
        </div>

        <div className="flex-shrink-0">
          <button
            onClick={onToggle}
            className={`w-12 h-6 rounded-full transition-colors flex items-center ${
              enabled ? 'bg-blue-600 justify-end' : 'bg-gray-300 justify-start'
            } px-1`}
          >
            <div className="w-4 h-4 bg-white rounded-full" />
          </button>
        </div>
      </div>
    </div>
  );
}
