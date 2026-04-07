import { useState, useEffect } from 'react';
import { MessageSquare, Save, Eye, EyeOff, RefreshCw, BarChart3, CheckCircle, AlertCircle } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { chatbotService } from '../../services/chatbotService';

interface ChatbotSettingsData {
  id: string;
  is_enabled: boolean;
  openai_api_key: string | null;
  openai_model: string;
  temperature: number;
  system_prompt: string;
  max_tokens: number;
}

interface KnowledgeBaseEntry {
  id: string;
  category: string;
  question: string;
  answer: string;
  keywords: string[];
  priority: number;
  is_active: boolean;
}

export default function ChatbotSettings() {
  const [settings, setSettings] = useState<ChatbotSettingsData | null>(null);
  const [knowledgeBase, setKnowledgeBase] = useState<KnowledgeBaseEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showApiKey, setShowApiKey] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [activeTab, setActiveTab] = useState<'settings' | 'knowledge' | 'analytics'>('settings');

  useEffect(() => {
    loadSettings();
    loadKnowledgeBase();
  }, []);

  const loadSettings = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('chatbot_settings')
      .select('*')
      .maybeSingle();

    if (error) {
      console.error('Failed to load settings:', error);
      setMessage({ type: 'error', text: `Failed to load chatbot settings: ${error.message}` });
    } else if (data) {
      setSettings(data);
    } else {
      // No settings found - create default
      console.log('No chatbot settings found, attempting to create default');
      const { data: newSettings, error: insertError } = await supabase
        .from('chatbot_settings')
        .insert({
          is_enabled: true,
          openai_model: 'gpt-4o-mini',
          temperature: 0.7,
          max_tokens: 1500,
          system_prompt: 'You are a helpful customer service assistant for Scan2Tray, a Whatnot order management system. Help customers with features, troubleshooting, and questions about the platform.'
        })
        .select()
        .maybeSingle();

      if (insertError) {
        console.error('Failed to create default settings:', insertError);
        setMessage({ type: 'error', text: `Failed to initialize chatbot settings: ${insertError.message}. You may not have admin permissions.` });
      } else if (newSettings) {
        setSettings(newSettings);
        setMessage({ type: 'success', text: 'Default chatbot settings created!' });
        setTimeout(() => setMessage(null), 3000);
      }
    }
    setLoading(false);
  };

  const loadKnowledgeBase = async () => {
    const { data, error } = await supabase
      .from('chatbot_knowledge_base')
      .select('*')
      .order('priority', { ascending: false });

    if (error) {
      console.error('Failed to load knowledge base:', error);
    } else if (data) {
      setKnowledgeBase(data);
    }
  };

  const handleSaveSettings = async () => {
    if (!settings) return;

    setSaving(true);
    setMessage(null);

    const { error } = await supabase
      .from('chatbot_settings')
      .update({
        is_enabled: settings.is_enabled,
        openai_api_key: settings.openai_api_key,
        openai_model: settings.openai_model,
        temperature: settings.temperature,
        system_prompt: settings.system_prompt,
        max_tokens: settings.max_tokens,
        updated_at: new Date().toISOString()
      })
      .eq('id', settings.id);

    if (error) {
      setMessage({ type: 'error', text: 'Failed to save settings: ' + error.message });
    } else {
      setMessage({ type: 'success', text: 'Settings saved successfully!' });
      setTimeout(() => setMessage(null), 3000);
    }

    setSaving(false);
  };

  const handleToggleChatbot = async () => {
    if (!settings) return;

    const newEnabled = !settings.is_enabled;
    setSettings({ ...settings, is_enabled: newEnabled });

    const { error } = await supabase
      .from('chatbot_settings')
      .update({ is_enabled: newEnabled, updated_at: new Date().toISOString() })
      .eq('id', settings.id);

    if (error) {
      setMessage({ type: 'error', text: 'Failed to toggle chatbot' });
      setSettings({ ...settings, is_enabled: !newEnabled });
    } else {
      setMessage({
        type: 'success',
        text: `Chatbot ${newEnabled ? 'enabled' : 'disabled'} successfully!`
      });
      setTimeout(() => setMessage(null), 3000);
    }
  };

  const handleToggleKnowledgeEntry = async (id: string, currentStatus: boolean) => {
    const { error } = await supabase
      .from('chatbot_knowledge_base')
      .update({ is_active: !currentStatus })
      .eq('id', id);

    if (error) {
      setMessage({ type: 'error', text: 'Failed to update knowledge base entry' });
    } else {
      loadKnowledgeBase();
      setMessage({ type: 'success', text: 'Knowledge base updated!' });
      setTimeout(() => setMessage(null), 2000);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-12">
        <RefreshCw className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  if (!settings) {
    return (
      <div className="p-6 text-center">
        <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
        <p className="text-gray-600">Failed to load chatbot settings</p>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <div className="mb-8">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-blue-100 p-3 rounded-lg">
              <MessageSquare className="w-8 h-8 text-blue-600" />
            </div>
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Customer Service Chatbot</h1>
              <p className="text-gray-600">Configure AI-powered customer support</p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-right">
              <div className="text-sm font-medium text-gray-700">Chatbot Status</div>
              <div className={`text-lg font-bold ${settings.is_enabled ? 'text-green-600' : 'text-red-600'}`}>
                {settings.is_enabled ? 'Enabled' : 'Disabled'}
              </div>
            </div>
            <button
              onClick={handleToggleChatbot}
              className={`relative inline-flex h-12 w-24 items-center rounded-full transition-colors ${
                settings.is_enabled ? 'bg-green-500' : 'bg-gray-300'
              }`}
            >
              <span
                className={`inline-block h-10 w-10 transform rounded-full bg-white transition-transform ${
                  settings.is_enabled ? 'translate-x-12' : 'translate-x-1'
                }`}
              />
            </button>
          </div>
        </div>
      </div>

      {message && (
        <div
          className={`mb-6 p-4 rounded-lg flex items-center gap-3 ${
            message.type === 'success'
              ? 'bg-green-50 border border-green-200 text-green-800'
              : 'bg-red-50 border border-red-200 text-red-800'
          }`}
        >
          {message.type === 'success' ? (
            <CheckCircle className="w-5 h-5" />
          ) : (
            <AlertCircle className="w-5 h-5" />
          )}
          <span>{message.text}</span>
        </div>
      )}

      <div className="bg-white rounded-xl shadow-lg border border-gray-200">
        <div className="border-b border-gray-200">
          <div className="flex">
            <button
              onClick={() => setActiveTab('settings')}
              className={`px-6 py-4 font-semibold transition-colors ${
                activeTab === 'settings'
                  ? 'text-blue-600 border-b-2 border-blue-600'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Settings
            </button>
            <button
              onClick={() => setActiveTab('knowledge')}
              className={`px-6 py-4 font-semibold transition-colors ${
                activeTab === 'knowledge'
                  ? 'text-blue-600 border-b-2 border-blue-600'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Knowledge Base
            </button>
            <button
              onClick={() => setActiveTab('analytics')}
              className={`px-6 py-4 font-semibold transition-colors ${
                activeTab === 'analytics'
                  ? 'text-blue-600 border-b-2 border-blue-600'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Analytics
            </button>
          </div>
        </div>

        <div className="p-6">
          {activeTab === 'settings' && (
            <div className="space-y-6">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  OpenAI API Key
                </label>
                <div className="relative">
                  <input
                    type={showApiKey ? 'text' : 'password'}
                    value={settings.openai_api_key || ''}
                    onChange={(e) => setSettings({ ...settings, openai_api_key: e.target.value })}
                    placeholder="sk-..."
                    className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:border-blue-500 focus:outline-none pr-12"
                  />
                  <button
                    type="button"
                    onClick={() => setShowApiKey(!showApiKey)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
                  >
                    {showApiKey ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                </div>
                <p className="text-sm text-gray-500 mt-1">
                  Your OpenAI API key. Get one at <a href="https://platform.openai.com/api-keys" target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">platform.openai.com</a>
                </p>
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  AI Model
                </label>
                <select
                  value={settings.openai_model}
                  onChange={(e) => setSettings({ ...settings, openai_model: e.target.value })}
                  className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:border-blue-500 focus:outline-none"
                >
                  <option value="gpt-4o-mini">GPT-4o Mini (Recommended - Fast & Cost-effective)</option>
                  <option value="gpt-4o">GPT-4o (Most Capable)</option>
                  <option value="gpt-4-turbo">GPT-4 Turbo</option>
                  <option value="gpt-3.5-turbo">GPT-3.5 Turbo (Budget)</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Temperature: {settings.temperature.toFixed(1)}
                </label>
                <input
                  type="range"
                  min="0"
                  max="2"
                  step="0.1"
                  value={settings.temperature}
                  onChange={(e) => setSettings({ ...settings, temperature: parseFloat(e.target.value) })}
                  className="w-full"
                />
                <p className="text-sm text-gray-500 mt-1">
                  Lower = more focused, Higher = more creative (Recommended: 0.7)
                </p>
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Max Response Length
                </label>
                <input
                  type="number"
                  min="100"
                  max="4000"
                  step="100"
                  value={settings.max_tokens}
                  onChange={(e) => setSettings({ ...settings, max_tokens: parseInt(e.target.value) })}
                  className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:border-blue-500 focus:outline-none"
                />
                <p className="text-sm text-gray-500 mt-1">
                  Maximum tokens for AI responses (Recommended: 1500)
                </p>
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  System Prompt
                </label>
                <textarea
                  value={settings.system_prompt}
                  onChange={(e) => setSettings({ ...settings, system_prompt: e.target.value })}
                  rows={10}
                  className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:border-blue-500 focus:outline-none font-mono text-sm"
                  placeholder="Instructions for the AI assistant..."
                />
                <p className="text-sm text-gray-500 mt-1">
                  Core instructions that define the chatbot's personality and behavior
                </p>
              </div>

              <button
                onClick={handleSaveSettings}
                disabled={saving}
                className="w-full bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700 transition-colors disabled:bg-blue-400 flex items-center justify-center gap-2 font-semibold"
              >
                {saving ? (
                  <>
                    <RefreshCw className="w-5 h-5 animate-spin" />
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
          )}

          {activeTab === 'knowledge' && (
            <div className="space-y-4">
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
                <h3 className="font-semibold text-blue-900 mb-2">Knowledge Base</h3>
                <p className="text-sm text-blue-800">
                  These entries are automatically included in the chatbot's context to provide accurate answers about Scan2Tray.
                  Toggle entries on/off as needed.
                </p>
              </div>

              {knowledgeBase.map((entry) => (
                <div
                  key={entry.id}
                  className={`border-2 rounded-lg p-4 ${
                    entry.is_active
                      ? 'border-green-200 bg-green-50'
                      : 'border-gray-200 bg-gray-50'
                  }`}
                >
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <span className="px-3 py-1 bg-blue-100 text-blue-700 rounded-full text-xs font-semibold">
                          {entry.category}
                        </span>
                        <span className="text-sm text-gray-500">Priority: {entry.priority}</span>
                      </div>
                      <h4 className="font-semibold text-gray-900 mb-2">{entry.question}</h4>
                      <p className="text-sm text-gray-700 whitespace-pre-line">{entry.answer}</p>
                      {entry.keywords.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-2">
                          {entry.keywords.map((keyword, i) => (
                            <span key={i} className="px-2 py-1 bg-gray-200 text-gray-700 rounded text-xs">
                              {keyword}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                    <button
                      onClick={() => handleToggleKnowledgeEntry(entry.id, entry.is_active)}
                      className={`ml-4 px-4 py-2 rounded-lg font-semibold text-sm transition-colors ${
                        entry.is_active
                          ? 'bg-green-600 text-white hover:bg-green-700'
                          : 'bg-gray-300 text-gray-700 hover:bg-gray-400'
                      }`}
                    >
                      {entry.is_active ? 'Active' : 'Inactive'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'analytics' && (
            <div className="text-center py-12">
              <BarChart3 className="w-16 h-16 text-gray-400 mx-auto mb-4" />
              <h3 className="text-xl font-semibold text-gray-700 mb-2">Analytics Dashboard</h3>
              <p className="text-gray-600">
                Conversation analytics and insights will be available here.
                Track customer interactions, common questions, and chatbot performance.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
