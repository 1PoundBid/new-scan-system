import { useState, useEffect } from 'react';
import { Shield, Save, AlertCircle, CheckCircle, Lock, Users, Clock, Globe } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useOrganization } from '../contexts/OrganizationContext';

interface SecuritySettings {
  id: string;
  org_id: string;
  require_2fa: boolean;
  session_timeout_minutes: number;
  require_email_verification: boolean;
  allowed_email_domains: string[];
  password_min_length: number;
  password_require_uppercase: boolean;
  password_require_lowercase: boolean;
  password_require_numbers: boolean;
  password_require_special: boolean;
  max_login_attempts: number;
  lockout_duration_minutes: number;
  allow_social_login: boolean;
  ip_whitelist_enabled: boolean;
}

export default function SecuritySettings() {
  const { organization } = useOrganization();
  const [settings, setSettings] = useState<SecuritySettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [emailDomainInput, setEmailDomainInput] = useState('');

  useEffect(() => {
    if (organization) {
      loadSettings();
    }
  }, [organization]);

  const loadSettings = async () => {
    if (!organization) return;

    try {
      const { data, error } = await supabase
        .from('organization_security_settings')
        .select('*')
        .eq('org_id', organization.id)
        .single();

      if (error) throw error;
      setSettings(data);
    } catch (err: any) {
      console.error('Error loading security settings:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const saveSettings = async () => {
    if (!organization || !settings) return;

    try {
      setSaving(true);
      setError(null);
      setSuccess(false);

      const { error: updateError } = await supabase
        .from('organization_security_settings')
        .update({
          ...settings,
          updated_at: new Date().toISOString(),
        })
        .eq('org_id', organization.id);

      if (updateError) throw updateError;

      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
    } catch (err: any) {
      console.error('Error saving security settings:', err);
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const updateSetting = <K extends keyof SecuritySettings>(
    key: K,
    value: SecuritySettings[K]
  ) => {
    if (!settings) return;
    setSettings({ ...settings, [key]: value });
  };

  const addEmailDomain = () => {
    if (!settings || !emailDomainInput.trim()) return;

    const domain = emailDomainInput.trim().toLowerCase();
    if (!settings.allowed_email_domains.includes(domain)) {
      updateSetting('allowed_email_domains', [...settings.allowed_email_domains, domain]);
    }
    setEmailDomainInput('');
  };

  const removeEmailDomain = (domain: string) => {
    if (!settings) return;
    updateSetting(
      'allowed_email_domains',
      settings.allowed_email_domains.filter((d) => d !== domain)
    );
  };

  if (loading) {
    return (
      <div className="bg-white rounded-lg shadow p-6">
        <div className="text-gray-500">Loading security settings...</div>
      </div>
    );
  }

  if (!settings) {
    return (
      <div className="bg-white rounded-lg shadow p-6">
        <div className="text-red-600">Failed to load security settings</div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow">
      <div className="p-6 border-b border-gray-200">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
              <Shield className="w-6 h-6" />
              Security Settings
            </h2>
            <p className="text-sm text-gray-600 mt-1">
              Configure security policies for your organization
            </p>
          </div>
        </div>
      </div>

      {success && (
        <div className="mx-6 mt-6 p-4 bg-green-50 border border-green-200 rounded-lg flex items-center gap-3">
          <CheckCircle className="w-5 h-5 text-green-600" />
          <p className="text-sm text-green-900">Security settings saved successfully</p>
        </div>
      )}

      {error && (
        <div className="mx-6 mt-6 p-4 bg-red-50 border border-red-200 rounded-lg flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
          <p className="text-sm text-red-900">{error}</p>
        </div>
      )}

      <div className="p-6 space-y-8">
        {/* Authentication Settings */}
        <div>
          <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
            <Lock className="w-5 h-5" />
            Authentication
          </h3>
          <div className="space-y-4">
            <label className="flex items-center justify-between p-4 border border-gray-200 rounded-lg hover:bg-gray-50 cursor-pointer">
              <div>
                <div className="font-medium text-gray-900">Require Two-Factor Authentication</div>
                <div className="text-sm text-gray-600">
                  All users must enable 2FA to access the organization
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.require_2fa}
                onChange={(e) => updateSetting('require_2fa', e.target.checked)}
                className="w-5 h-5 text-blue-600 rounded focus:ring-2 focus:ring-blue-500"
              />
            </label>

            <label className="flex items-center justify-between p-4 border border-gray-200 rounded-lg hover:bg-gray-50 cursor-pointer">
              <div>
                <div className="font-medium text-gray-900">Require Email Verification</div>
                <div className="text-sm text-gray-600">
                  Users must verify their email before accessing the system
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.require_email_verification}
                onChange={(e) => updateSetting('require_email_verification', e.target.checked)}
                className="w-5 h-5 text-blue-600 rounded focus:ring-2 focus:ring-blue-500"
              />
            </label>

            <label className="flex items-center justify-between p-4 border border-gray-200 rounded-lg hover:bg-gray-50 cursor-pointer">
              <div>
                <div className="font-medium text-gray-900">Allow Social Login</div>
                <div className="text-sm text-gray-600">
                  Enable Google and Microsoft authentication
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.allow_social_login}
                onChange={(e) => updateSetting('allow_social_login', e.target.checked)}
                className="w-5 h-5 text-blue-600 rounded focus:ring-2 focus:ring-blue-500"
              />
            </label>
          </div>
        </div>

        {/* Session Management */}
        <div>
          <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
            <Clock className="w-5 h-5" />
            Session Management
          </h3>
          <div className="space-y-4">
            <div className="p-4 border border-gray-200 rounded-lg">
              <label className="block font-medium text-gray-900 mb-2">
                Session Timeout (minutes)
              </label>
              <input
                type="number"
                value={settings.session_timeout_minutes}
                onChange={(e) =>
                  updateSetting('session_timeout_minutes', parseInt(e.target.value))
                }
                min="5"
                max="43200"
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
              <p className="text-sm text-gray-600 mt-2">
                Users will be logged out after this period of inactivity
              </p>
            </div>
          </div>
        </div>

        {/* Password Policy */}
        <div>
          <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
            <Lock className="w-5 h-5" />
            Password Policy
          </h3>
          <div className="space-y-4">
            <div className="p-4 border border-gray-200 rounded-lg">
              <label className="block font-medium text-gray-900 mb-2">
                Minimum Password Length
              </label>
              <input
                type="number"
                value={settings.password_min_length}
                onChange={(e) => updateSetting('password_min_length', parseInt(e.target.value))}
                min="8"
                max="128"
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>

            <label className="flex items-center justify-between p-4 border border-gray-200 rounded-lg hover:bg-gray-50 cursor-pointer">
              <span className="font-medium text-gray-900">Require Uppercase Letters</span>
              <input
                type="checkbox"
                checked={settings.password_require_uppercase}
                onChange={(e) => updateSetting('password_require_uppercase', e.target.checked)}
                className="w-5 h-5 text-blue-600 rounded focus:ring-2 focus:ring-blue-500"
              />
            </label>

            <label className="flex items-center justify-between p-4 border border-gray-200 rounded-lg hover:bg-gray-50 cursor-pointer">
              <span className="font-medium text-gray-900">Require Lowercase Letters</span>
              <input
                type="checkbox"
                checked={settings.password_require_lowercase}
                onChange={(e) => updateSetting('password_require_lowercase', e.target.checked)}
                className="w-5 h-5 text-blue-600 rounded focus:ring-2 focus:ring-blue-500"
              />
            </label>

            <label className="flex items-center justify-between p-4 border border-gray-200 rounded-lg hover:bg-gray-50 cursor-pointer">
              <span className="font-medium text-gray-900">Require Numbers</span>
              <input
                type="checkbox"
                checked={settings.password_require_numbers}
                onChange={(e) => updateSetting('password_require_numbers', e.target.checked)}
                className="w-5 h-5 text-blue-600 rounded focus:ring-2 focus:ring-blue-500"
              />
            </label>

            <label className="flex items-center justify-between p-4 border border-gray-200 rounded-lg hover:bg-gray-50 cursor-pointer">
              <span className="font-medium text-gray-900">Require Special Characters</span>
              <input
                type="checkbox"
                checked={settings.password_require_special}
                onChange={(e) => updateSetting('password_require_special', e.target.checked)}
                className="w-5 h-5 text-blue-600 rounded focus:ring-2 focus:ring-blue-500"
              />
            </label>
          </div>
        </div>

        {/* Login Protection */}
        <div>
          <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
            <Shield className="w-5 h-5" />
            Login Protection
          </h3>
          <div className="space-y-4">
            <div className="p-4 border border-gray-200 rounded-lg">
              <label className="block font-medium text-gray-900 mb-2">
                Maximum Login Attempts
              </label>
              <input
                type="number"
                value={settings.max_login_attempts}
                onChange={(e) => updateSetting('max_login_attempts', parseInt(e.target.value))}
                min="3"
                max="10"
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
              <p className="text-sm text-gray-600 mt-2">
                Account will be locked after this many failed attempts
              </p>
            </div>

            <div className="p-4 border border-gray-200 rounded-lg">
              <label className="block font-medium text-gray-900 mb-2">
                Lockout Duration (minutes)
              </label>
              <input
                type="number"
                value={settings.lockout_duration_minutes}
                onChange={(e) =>
                  updateSetting('lockout_duration_minutes', parseInt(e.target.value))
                }
                min="5"
                max="1440"
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
              <p className="text-sm text-gray-600 mt-2">
                How long the account will be locked after max attempts
              </p>
            </div>
          </div>
        </div>

        {/* Access Control */}
        <div>
          <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
            <Globe className="w-5 h-5" />
            Access Control
          </h3>
          <div className="space-y-4">
            <label className="flex items-center justify-between p-4 border border-gray-200 rounded-lg hover:bg-gray-50 cursor-pointer">
              <div>
                <div className="font-medium text-gray-900">Enable IP Whitelisting</div>
                <div className="text-sm text-gray-600">
                  Only allow access from specific IP addresses (Enterprise only)
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.ip_whitelist_enabled}
                onChange={(e) => updateSetting('ip_whitelist_enabled', e.target.checked)}
                className="w-5 h-5 text-blue-600 rounded focus:ring-2 focus:ring-blue-500"
              />
            </label>

            <div className="p-4 border border-gray-200 rounded-lg">
              <label className="block font-medium text-gray-900 mb-2">
                Allowed Email Domains
              </label>
              <div className="flex gap-2 mb-2">
                <input
                  type="text"
                  value={emailDomainInput}
                  onChange={(e) => setEmailDomainInput(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && addEmailDomain()}
                  placeholder="e.g., company.com"
                  className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
                <button
                  onClick={addEmailDomain}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                >
                  Add
                </button>
              </div>
              {settings.allowed_email_domains.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-3">
                  {settings.allowed_email_domains.map((domain) => (
                    <span
                      key={domain}
                      className="inline-flex items-center gap-2 px-3 py-1 bg-blue-100 text-blue-900 rounded-full text-sm"
                    >
                      {domain}
                      <button
                        onClick={() => removeEmailDomain(domain)}
                        className="hover:text-blue-700"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              )}
              <p className="text-sm text-gray-600 mt-2">
                Only allow signups from these email domains (leave empty to allow all)
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="p-6 border-t border-gray-200 bg-gray-50">
        <button
          onClick={saveSettings}
          disabled={saving}
          className="flex items-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Save className="w-5 h-5" />
          {saving ? 'Saving...' : 'Save Settings'}
        </button>
      </div>
    </div>
  );
}
