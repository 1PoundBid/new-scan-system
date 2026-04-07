import { useState, useEffect } from 'react';
import { Key, Plus, Trash2, Copy, CheckCircle, AlertCircle, Eye, EyeOff } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useOrganization } from '../contexts/OrganizationContext';

interface ApiKey {
  id: string;
  name: string;
  key_prefix: string;
  permissions: string[];
  last_used_at: string | null;
  created_at: string;
  is_active: boolean;
}

export default function ApiKeyManagement() {
  const { organization } = useOrganization();
  const [apiKeys, setApiKeys] = useState<ApiKey[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newKeyName, setNewKeyName] = useState('');
  const [newKeyValue, setNewKeyValue] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (organization) {
      loadApiKeys();
    }
  }, [organization]);

  const loadApiKeys = async () => {
    if (!organization) return;

    try {
      const { data, error } = await supabase
        .from('api_keys')
        .select('*')
        .eq('org_id', organization.id)
        .eq('is_active', true)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setApiKeys(data || []);
    } catch (err: any) {
      console.error('Error loading API keys:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const createApiKey = async () => {
    if (!organization || !newKeyName.trim()) return;

    try {
      setLoading(true);
      setError(null);

      // Generate API key
      const { data: keyData, error: keyError } = await supabase.rpc('generate_api_key');

      if (keyError) throw keyError;

      const apiKey = keyData as string;
      const keyPrefix = apiKey.substring(0, 12);

      // Hash the key for storage
      const { data: hashData, error: hashError } = await supabase.rpc('hash_api_key', {
        api_key: apiKey,
      });

      if (hashError) throw hashError;

      const keyHash = hashData as string;

      // Store the key
      const { data: { user } } = await supabase.auth.getUser();

      const { error: insertError } = await supabase.from('api_keys').insert({
        org_id: organization.id,
        name: newKeyName.trim(),
        key_hash: keyHash,
        key_prefix: keyPrefix,
        permissions: [],
        created_by: user?.id,
      });

      if (insertError) throw insertError;

      // Show the key to user (only time they'll see it)
      setNewKeyValue(apiKey);
      setNewKeyName('');
      await loadApiKeys();
    } catch (err: any) {
      console.error('Error creating API key:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const revokeApiKey = async (keyId: string) => {
    if (!confirm('Are you sure you want to revoke this API key? This action cannot be undone.')) {
      return;
    }

    try {
      const { data: { user } } = await supabase.auth.getUser();

      const { error } = await supabase
        .from('api_keys')
        .update({
          is_active: false,
          revoked_at: new Date().toISOString(),
          revoked_by: user?.id,
          revoked_reason: 'Manually revoked by user',
        })
        .eq('id', keyId);

      if (error) throw error;

      await loadApiKeys();
    } catch (err: any) {
      console.error('Error revoking API key:', err);
      setError(err.message);
    }
  };

  const copyToClipboard = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  };

  if (loading && apiKeys.length === 0) {
    return (
      <div className="bg-white rounded-lg shadow p-6">
        <div className="text-gray-500">Loading API keys...</div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow">
      <div className="p-6 border-b border-gray-200">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
              <Key className="w-6 h-6" />
              API Keys
            </h2>
            <p className="text-sm text-gray-600 mt-1">
              Manage API keys for integrations and external services
            </p>
          </div>
          <button
            onClick={() => setShowCreateModal(true)}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-semibold"
          >
            <Plus className="w-5 h-5" />
            Create API Key
          </button>
        </div>
      </div>

      {error && (
        <div className="mx-6 mt-6 p-4 bg-red-50 border border-red-200 rounded-lg flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
          <p className="text-sm text-red-900">{error}</p>
        </div>
      )}

      <div className="p-6">
        {apiKeys.length === 0 ? (
          <div className="text-center py-12">
            <Key className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-gray-900 mb-2">No API Keys</h3>
            <p className="text-gray-600 mb-4">
              Create an API key to integrate with external services
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {apiKeys.map((key) => (
              <div
                key={key.id}
                className="border border-gray-200 rounded-lg p-4 hover:border-gray-300 transition-colors"
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <h3 className="font-semibold text-gray-900">{key.name}</h3>
                    <p className="text-sm text-gray-600 font-mono mt-1">{key.key_prefix}...</p>
                    <div className="flex items-center gap-4 mt-2 text-xs text-gray-500">
                      <span>Created {new Date(key.created_at).toLocaleDateString()}</span>
                      {key.last_used_at && (
                        <span>
                          Last used {new Date(key.last_used_at).toLocaleDateString()}
                        </span>
                      )}
                    </div>
                  </div>
                  <button
                    onClick={() => revokeApiKey(key.id)}
                    className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                    title="Revoke API key"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {showCreateModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full">
            <div className="p-6 border-b border-gray-200">
              <h3 className="text-xl font-bold text-gray-900">Create API Key</h3>
            </div>

            {newKeyValue ? (
              <div className="p-6">
                <div className="mb-6">
                  <div className="flex items-start gap-3 p-4 bg-yellow-50 border border-yellow-200 rounded-lg mb-4">
                    <AlertCircle className="w-5 h-5 text-yellow-600 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="text-sm font-semibold text-yellow-900 mb-1">
                        Save this API key
                      </p>
                      <p className="text-xs text-yellow-800">
                        This is the only time you'll see this key. Store it securely.
                      </p>
                    </div>
                  </div>

                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Your API Key
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      value={newKeyValue}
                      readOnly
                      className="w-full px-4 py-3 pr-12 border border-gray-300 rounded-lg bg-gray-50 font-mono text-sm"
                    />
                    <button
                      onClick={() => copyToClipboard(newKeyValue)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-gray-600 hover:bg-gray-200 rounded transition-colors"
                      title="Copy to clipboard"
                    >
                      {copied ? (
                        <CheckCircle className="w-5 h-5 text-green-600" />
                      ) : (
                        <Copy className="w-5 h-5" />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  onClick={() => {
                    setShowCreateModal(false);
                    setNewKeyValue(null);
                  }}
                  className="w-full bg-blue-600 text-white py-3 rounded-lg font-semibold hover:bg-blue-700 transition-colors"
                >
                  Done
                </button>
              </div>
            ) : (
              <div className="p-6">
                <div className="mb-6">
                  <label htmlFor="keyName" className="block text-sm font-semibold text-gray-700 mb-2">
                    Key Name
                  </label>
                  <input
                    id="keyName"
                    type="text"
                    value={newKeyName}
                    onChange={(e) => setNewKeyName(e.target.value)}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    placeholder="e.g., Production API"
                    autoFocus
                  />
                  <p className="text-xs text-gray-600 mt-2">
                    Choose a descriptive name to identify where this key will be used
                  </p>
                </div>

                <div className="flex gap-3">
                  <button
                    onClick={() => {
                      setShowCreateModal(false);
                      setNewKeyName('');
                    }}
                    className="flex-1 px-4 py-3 bg-gray-200 text-gray-900 rounded-lg hover:bg-gray-300 transition-colors font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={createApiKey}
                    disabled={!newKeyName.trim() || loading}
                    className="flex-1 px-4 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {loading ? 'Creating...' : 'Create Key'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
