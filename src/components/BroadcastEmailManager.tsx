import React, { useState, useEffect } from 'react';
import { Megaphone, Send, Users, Eye, MousePointer, Calendar, Plus, Trash2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { useOrganization } from '../contexts/OrganizationContext';

interface Broadcast {
  id: string;
  subject: string;
  body_html: string;
  body_text: string;
  status: 'draft' | 'scheduled' | 'sending' | 'sent' | 'canceled';
  total_recipients: number;
  sent_count: number;
  opened_count: number;
  clicked_count: number;
  scheduled_for: string | null;
  created_at: string;
}

export function BroadcastEmailManager() {
  const { user } = useAuth();
  const { currentOrg } = useOrganization();
  const [broadcasts, setBroadcasts] = useState<Broadcast[]>([]);
  const [loading, setLoading] = useState(true);
  const [showComposer, setShowComposer] = useState(false);
  const [composerData, setComposerData] = useState({
    subject: '',
    body_html: '',
  });
  const [sending, setSending] = useState(false);

  useEffect(() => {
    loadBroadcasts();
  }, [currentOrg]);

  const loadBroadcasts = async () => {
    if (!currentOrg) return;

    try {
      const { data, error } = await supabase
        .from('broadcast_emails')
        .select('*')
        .eq('org_id', currentOrg.id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setBroadcasts(data || []);
    } catch (error) {
      console.error('Error loading broadcasts:', error);
    } finally {
      setLoading(false);
    }
  };

  const createBroadcast = async () => {
    if (!currentOrg || !user) return;

    if (!composerData.subject.trim() || !composerData.body_html.trim()) {
      alert('Please fill in both subject and message');
      return;
    }

    try {
      const { data, error } = await supabase
        .from('broadcast_emails')
        .insert({
          org_id: currentOrg.id,
          subject: composerData.subject,
          body_html: composerData.body_html,
          body_text: composerData.body_html.replace(/<[^>]*>/g, ''),
          status: 'draft',
          created_by: user.id,
        })
        .select()
        .single();

      if (error) throw error;

      setBroadcasts([data, ...broadcasts]);
      setComposerData({ subject: '', body_html: '' });
      setShowComposer(false);
    } catch (error) {
      console.error('Error creating broadcast:', error);
      alert('Failed to create broadcast');
    }
  };

  const sendBroadcast = async (broadcastId: string) => {
    if (!confirm('Are you sure you want to send this broadcast to all team members?')) {
      return;
    }

    setSending(true);
    try {
      const response = await supabase.functions.invoke('send-broadcast-email', {
        body: { broadcast_id: broadcastId },
      });

      if (response.error) throw response.error;

      await loadBroadcasts();
      alert('Broadcast queued successfully!');
    } catch (error) {
      console.error('Error sending broadcast:', error);
      alert('Failed to send broadcast');
    } finally {
      setSending(false);
    }
  };

  const deleteBroadcast = async (broadcastId: string) => {
    if (!confirm('Are you sure you want to delete this broadcast?')) {
      return;
    }

    try {
      const { error } = await supabase
        .from('broadcast_emails')
        .delete()
        .eq('id', broadcastId);

      if (error) throw error;

      setBroadcasts(broadcasts.filter(b => b.id !== broadcastId));
    } catch (error) {
      console.error('Error deleting broadcast:', error);
      alert('Failed to delete broadcast');
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'sent':
        return 'bg-green-100 text-green-800';
      case 'sending':
        return 'bg-blue-100 text-blue-800';
      case 'scheduled':
        return 'bg-yellow-100 text-yellow-800';
      case 'draft':
        return 'bg-gray-100 text-gray-800';
      case 'canceled':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Broadcast Emails</h2>
          <p className="mt-1 text-sm text-gray-600">
            Send announcements and updates to your team members
          </p>
        </div>
        <button
          onClick={() => setShowComposer(true)}
          className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
        >
          <Plus className="w-5 h-5" />
          New Broadcast
        </button>
      </div>

      {showComposer && (
        <div className="bg-white rounded-lg border border-gray-200 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold text-gray-900">Compose Broadcast</h3>
            <button
              onClick={() => {
                setShowComposer(false);
                setComposerData({ subject: '', body_html: '' });
              }}
              className="text-gray-400 hover:text-gray-600"
            >
              ×
            </button>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Subject
            </label>
            <input
              type="text"
              value={composerData.subject}
              onChange={(e) =>
                setComposerData({ ...composerData, subject: e.target.value })
              }
              placeholder="Enter email subject"
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Message
            </label>
            <textarea
              value={composerData.body_html}
              onChange={(e) =>
                setComposerData({ ...composerData, body_html: e.target.value })
              }
              placeholder="Enter your message (HTML supported)"
              rows={10}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent font-mono text-sm"
            />
            <p className="mt-1 text-xs text-gray-500">
              You can use HTML formatting in your message
            </p>
          </div>

          <div className="flex gap-3">
            <button
              onClick={createBroadcast}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              Save Draft
            </button>
            <button
              onClick={() => {
                setShowComposer(false);
                setComposerData({ subject: '', body_html: '' });
              }}
              className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {broadcasts.length === 0 ? (
        <div className="bg-gray-50 rounded-lg p-12 text-center">
          <Megaphone className="w-12 h-12 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-gray-900 mb-2">No broadcasts yet</h3>
          <p className="text-gray-600 mb-6">
            Create your first broadcast to send announcements to your team
          </p>
          <button
            onClick={() => setShowComposer(true)}
            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            <Plus className="w-5 h-5" />
            Create Broadcast
          </button>
        </div>
      ) : (
        <div className="grid gap-4">
          {broadcasts.map((broadcast) => (
            <div
              key={broadcast.id}
              className="bg-white rounded-lg border border-gray-200 p-6"
            >
              <div className="flex items-start justify-between mb-4">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-2">
                    <h3 className="text-lg font-semibold text-gray-900">
                      {broadcast.subject}
                    </h3>
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusColor(
                        broadcast.status
                      )}`}
                    >
                      {broadcast.status}
                    </span>
                  </div>
                  <p className="text-sm text-gray-600">
                    {new Date(broadcast.created_at).toLocaleDateString()} at{' '}
                    {new Date(broadcast.created_at).toLocaleTimeString()}
                  </p>
                </div>

                <div className="flex gap-2">
                  {broadcast.status === 'draft' && (
                    <>
                      <button
                        onClick={() => sendBroadcast(broadcast.id)}
                        disabled={sending}
                        className="inline-flex items-center gap-2 px-3 py-1.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50"
                      >
                        <Send className="w-4 h-4" />
                        Send
                      </button>
                      <button
                        onClick={() => deleteBroadcast(broadcast.id)}
                        className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </>
                  )}
                </div>
              </div>

              {broadcast.status !== 'draft' && (
                <div className="grid grid-cols-4 gap-4 pt-4 border-t border-gray-200">
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-gray-400" />
                    <div>
                      <p className="text-sm font-medium text-gray-900">
                        {broadcast.total_recipients}
                      </p>
                      <p className="text-xs text-gray-500">Recipients</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Send className="w-4 h-4 text-gray-400" />
                    <div>
                      <p className="text-sm font-medium text-gray-900">
                        {broadcast.sent_count}
                      </p>
                      <p className="text-xs text-gray-500">Sent</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Eye className="w-4 h-4 text-gray-400" />
                    <div>
                      <p className="text-sm font-medium text-gray-900">
                        {broadcast.opened_count}
                      </p>
                      <p className="text-xs text-gray-500">Opened</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <MousePointer className="w-4 h-4 text-gray-400" />
                    <div>
                      <p className="text-sm font-medium text-gray-900">
                        {broadcast.clicked_count}
                      </p>
                      <p className="text-xs text-gray-500">Clicked</p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
