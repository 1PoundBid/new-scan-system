import { useState, useEffect } from 'react';
import { ArrowLeft, Save, Home, Eye, EyeOff, CheckCircle, AlertCircle } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useOrganization } from '../contexts/OrganizationContext';

interface WhatnotSettingsProps {
  onBack: () => void;
  onBackToDashboard: () => void;
}

export default function WhatnotSettings({ onBack, onBackToDashboard }: WhatnotSettingsProps) {
  const { organization, loading: orgLoading } = useOrganization();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showApiKey, setShowApiKey] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'success' | 'error' | null>(null);

  const [settings, setSettings] = useState({
    operating_hours_start: '9',
    operating_hours_end: '22',
    whatnot_url: '',
    whatnot_username: '',
    whatnot_password: '',
    openai_api_key: '',
    notification_email: '',
    notification_phone: '',
  });

  useEffect(() => {
    if (organization?.id && !orgLoading) {
      loadSettings();
    }
  }, [organization?.id, orgLoading]);

  const loadSettings = async () => {
    if (!organization?.id) {
      console.error('No organization ID available');
      setLoading(false);
      return;
    }

    setLoading(true);
    console.log('[WhatnotSettings] Loading settings for org:', organization.id, organization.name);

    const { data, error } = await supabase
      .from('whatnot_settings')
      .select('*')
      .eq('org_id', organization.id);

    if (error) {
      console.error('[WhatnotSettings] Error loading settings:', error);
      setSaveStatus('error');
    } else if (data) {
      const settingsObj: Record<string, string> = {};
      data.forEach(item => {
        settingsObj[item.key] = item.value;
      });
      setSettings(prev => ({ ...prev, ...settingsObj }));
      console.log('[WhatnotSettings] Loaded', data.length, 'settings');
    }
    setLoading(false);
  };

  const handleSave = async () => {
    if (!organization?.id) {
      console.error('No organization ID available');
      setSaveStatus('error');
      return;
    }

    setSaving(true);
    setSaveStatus(null);

    try {
      console.log('[WhatnotSettings] Saving settings for org:', organization.id, organization.name);

      const updates = Object.entries(settings).map(([key, value]) => ({
        key,
        value: value.toString(),
        org_id: organization.id,
        updated_at: new Date().toISOString(),
      }));

      for (const update of updates) {
        const { error } = await supabase
          .from('whatnot_settings')
          .upsert(update, { onConflict: 'org_id,key' });

        if (error) {
          console.error('[WhatnotSettings] Error upserting setting:', update.key, error);
          throw error;
        }
      }

      console.log('[WhatnotSettings] Successfully saved', updates.length, 'settings');
      setSaveStatus('success');
      setTimeout(() => setSaveStatus(null), 3000);
    } catch (error) {
      console.error('[WhatnotSettings] Error saving settings:', error);
      setSaveStatus('error');
      setTimeout(() => setSaveStatus(null), 3000);
    } finally {
      setSaving(false);
    }
  };

  const handleChange = (key: string, value: string) => {
    setSettings(prev => ({ ...prev, [key]: value }));
  };

  if (orgLoading || loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading settings...</p>
        </div>
      </div>
    );
  }

  if (!organization) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="max-w-md w-full bg-white rounded-xl shadow-lg p-8 text-center">
          <AlertCircle className="w-16 h-16 text-red-600 mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Organization Not Found</h2>
          <p className="text-gray-600 mb-4">
            Unable to load organization settings. Please try logging out and back in.
          </p>
          <button
            onClick={onBackToDashboard}
            className="px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors"
          >
            Return to Dashboard
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-white to-gray-50">
      <div className="bg-gradient-to-r from-gray-700 to-gray-800 p-6 shadow-lg">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button
              onClick={onBack}
              className="p-2 hover:bg-gray-600 rounded-lg transition-colors"
            >
              <ArrowLeft className="w-6 h-6 text-white" />
            </button>
            <div>
              <h1 className="text-3xl font-bold text-white">Settings</h1>
              <p className="text-gray-300">Configure auto-responder settings</p>
            </div>
          </div>
          <button
            onClick={onBackToDashboard}
            className="flex items-center gap-2 px-4 py-2 bg-white text-gray-800 rounded-lg hover:bg-gray-100 transition-colors"
          >
            <Home className="w-5 h-5" />
            Return to Dashboard
          </button>
        </div>
      </div>

      <div className="max-w-4xl mx-auto p-6">
        {saveStatus && (
          <div className={`mb-6 p-4 rounded-lg flex items-center gap-3 ${
            saveStatus === 'success' ? 'bg-green-50 border border-green-200' : 'bg-red-50 border border-red-200'
          }`}>
            {saveStatus === 'success' ? (
              <>
                <CheckCircle className="w-5 h-5 text-green-600" />
                <p className="text-green-800 font-semibold">Settings saved successfully!</p>
              </>
            ) : (
              <>
                <AlertCircle className="w-5 h-5 text-red-600" />
                <p className="text-red-800 font-semibold">Failed to save settings. Please try again.</p>
              </>
            )}
          </div>
        )}

        <div className="bg-white rounded-xl shadow-lg p-8 space-y-8">
          <div>
            <h2 className="text-xl font-bold text-gray-900 mb-4">Operating Hours</h2>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Start Hour (24-hour format)
                </label>
                <input
                  type="number"
                  min="0"
                  max="23"
                  value={settings.operating_hours_start}
                  onChange={(e) => handleChange('operating_hours_start', e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  End Hour (24-hour format)
                </label>
                <input
                  type="number"
                  min="0"
                  max="23"
                  value={settings.operating_hours_end}
                  onChange={(e) => handleChange('operating_hours_end', e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                />
              </div>
            </div>
          </div>

          <div>
            <h2 className="text-xl font-bold text-gray-900 mb-4">Whatnot Credentials</h2>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Messages Page URL
                </label>
                <input
                  type="url"
                  value={settings.whatnot_url}
                  onChange={(e) => handleChange('whatnot_url', e.target.value)}
                  placeholder="https://www.whatnot.com/messages"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Username
                </label>
                <input
                  type="text"
                  value={settings.whatnot_username}
                  onChange={(e) => handleChange('whatnot_username', e.target.value)}
                  placeholder="Your Whatnot username"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={settings.whatnot_password}
                    onChange={(e) => handleChange('whatnot_password', e.target.value)}
                    placeholder="Your Whatnot password"
                    className="w-full px-4 py-2 pr-12 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div>
            <h2 className="text-xl font-bold text-gray-900 mb-4">OpenAI Configuration</h2>
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                OpenAI API Key
              </label>
              <div className="relative">
                <input
                  type={showApiKey ? 'text' : 'password'}
                  value={settings.openai_api_key}
                  onChange={(e) => handleChange('openai_api_key', e.target.value)}
                  placeholder="sk-..."
                  className="w-full px-4 py-2 pr-12 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none font-mono text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowApiKey(!showApiKey)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                >
                  {showApiKey ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>
          </div>

          <div>
            <h2 className="text-xl font-bold text-gray-900 mb-4">Notifications</h2>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Notification Email
                </label>
                <input
                  type="email"
                  value={settings.notification_email}
                  onChange={(e) => handleChange('notification_email', e.target.value)}
                  placeholder="your@email.com"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Notification Phone (for SMS via Twilio)
                </label>
                <input
                  type="tel"
                  value={settings.notification_phone}
                  onChange={(e) => handleChange('notification_phone', e.target.value)}
                  placeholder="+1234567890"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                />
              </div>
            </div>
          </div>

          <div className="pt-6 border-t border-gray-200">
            <button
              onClick={handleSave}
              disabled={saving}
              className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white rounded-lg font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {saving ? (
                <>
                  <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                  Saving...
                </>
              ) : (
                <>
                  <Save className="w-5 h-5" />
                  Save Settings
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
