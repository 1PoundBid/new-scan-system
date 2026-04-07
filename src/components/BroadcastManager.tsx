import { useState, useEffect } from 'react';
import { Send, Trash2, Bell, Clock, AlertCircle, Home } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useOrganization } from '../contexts/OrganizationContext';
import { useAuth } from '../contexts/AuthContext';

interface Announcement {
  id: string;
  title: string;
  message: string;
  priority: 'info' | 'warning' | 'urgent' | 'critical';
  created_by: string;
  created_at: string;
  expires_at: string;
  is_active: boolean;
}

export default function BroadcastManager({ onBack }: { onBack: () => void }) {
  const { organization } = useOrganization();
  const { user } = useAuth();
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [priority, setPriority] = useState<'info' | 'warning' | 'urgent' | 'critical'>('info');
  const [duration, setDuration] = useState(30);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [sending, setSending] = useState(false);
  const [userName, setUserName] = useState('');

  useEffect(() => {
    if (!organization) return;

    const savedName = localStorage.getItem('warehouse_user_name');
    if (!savedName) {
      const name = prompt('Enter your name for announcements:');
      if (name) {
        localStorage.setItem('warehouse_user_name', name);
        setUserName(name);
      }
    } else {
      setUserName(savedName);
    }

    loadAnnouncements();

    const subscription = supabase
      .channel('broadcast_manager_updates')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'broadcast_announcements' }, loadAnnouncements)
      .subscribe();

    return () => {
      subscription.unsubscribe();
    };
  }, [organization]);

  const loadAnnouncements = async () => {
    if (!organization) return;

    const { data } = await supabase
      .from('broadcast_announcements')
      .select('*')
      .eq('org_id', organization.id)
      .order('created_at', { ascending: false })
      .limit(20);

    if (data) {
      setAnnouncements(data);
    }
  };

  const handleSend = async () => {
    if (!title.trim() || !message.trim()) {
      alert('Please enter both title and message');
      return;
    }

    if (!userName) {
      alert('Please set your name first');
      return;
    }

    if (!organization) {
      alert('Organization not loaded');
      return;
    }

    setSending(true);

    const expiresAt = new Date();
    expiresAt.setMinutes(expiresAt.getMinutes() + duration);

    const { error } = await supabase.from('broadcast_announcements').insert({
      title: title.trim(),
      message: message.trim(),
      priority,
      created_by: userName,
      expires_at: expiresAt.toISOString(),
      is_active: true,
      org_id: organization.id
    });

    if (error) {
      alert('Failed to send announcement: ' + error.message);
    } else {
      setTitle('');
      setMessage('');
      setPriority('info');
      setDuration(30);
    }

    setSending(false);
  };

  const handleDeactivate = async (id: string) => {
    if (!confirm('Deactivate this announcement?')) return;
    if (!organization) return;

    await supabase
      .from('broadcast_announcements')
      .update({ is_active: false })
      .eq('id', id)
      .eq('org_id', organization.id);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Permanently delete this announcement?')) return;
    if (!organization) return;

    await supabase
      .from('broadcast_announcements')
      .delete()
      .eq('id', id)
      .eq('org_id', organization.id);
  };

  return (
    <div className="min-h-screen bg-gray-100 p-6">
      <div className="max-w-5xl mx-auto">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-3 sm:gap-4 min-w-0">
            <img src="/cdcaa044-9f49-4351-b1c0-e89676b9545e.png" alt="Scan2Tray Logo" className="h-16 sm:h-24 lg:h-36 w-auto flex-shrink-0" />
            <div className="min-w-0">
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-gray-900 mb-1 sm:mb-2 truncate">Broadcast Manager</h1>
              <p className="text-sm sm:text-base text-gray-600">Send urgent warehouse-wide announcements</p>
            </div>
          </div>
          <button
            onClick={onBack}
            className="w-full sm:w-auto bg-slate-600 hover:bg-slate-700 text-white px-4 sm:px-6 py-2 sm:py-3 rounded-lg transition-colors whitespace-nowrap flex items-center justify-center gap-2 flex-shrink-0"
          >
            <Home className="w-5 h-5" />
            Back to Dashboard
          </button>
        </div>

        <div className="bg-white rounded-xl shadow-lg p-6 mb-6">
          <div className="flex items-center gap-3 mb-6">
            <Bell className="w-6 h-6 text-blue-600" />
            <h2 className="text-2xl font-bold text-gray-900">Create New Announcement</h2>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">Announcement Title</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Warehouse Closing Early Today"
                className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:border-blue-500 focus:outline-none text-lg"
                maxLength={100}
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">Message</label>
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Enter the announcement details..."
                rows={3}
                className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:border-blue-500 focus:outline-none"
                maxLength={500}
              />
              <div className="text-xs text-gray-700 mt-1">{message.length}/500 characters</div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Priority Level</label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as 'info' | 'warning' | 'urgent' | 'critical')}
                  className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:border-blue-500 focus:outline-none"
                >
                  <option value="info">Info (Blue)</option>
                  <option value="warning">Warning (Yellow)</option>
                  <option value="urgent">Urgent (Orange)</option>
                  <option value="critical">Critical (Red, Flashing)</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Duration (minutes)</label>
                <input
                  type="number"
                  value={duration}
                  onChange={(e) => setDuration(parseInt(e.target.value) || 30)}
                  min={5}
                  max={1440}
                  className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>

            <button
              onClick={handleSend}
              disabled={sending || !title.trim() || !message.trim()}
              className="w-full px-6 py-4 bg-blue-600 hover:bg-blue-700 text-gray-900 rounded-lg font-semibold transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Send className="w-5 h-5" />
              {sending ? 'Sending...' : 'Send Announcement'}
            </button>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-lg p-6">
          <div className="flex items-center gap-3 mb-6">
            <Clock className="w-6 h-6 text-gray-600" />
            <h2 className="text-2xl font-bold text-gray-900">Recent Announcements</h2>
          </div>

          {announcements.length === 0 ? (
            <div className="text-center py-12">
              <AlertCircle className="w-16 h-16 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-500">No announcements yet</p>
            </div>
          ) : (
            <div className="space-y-3">
              {announcements.map((announcement) => {
                const isExpired = new Date(announcement.expires_at) < new Date();
                const isActive = announcement.is_active && !isExpired;

                return (
                  <div
                    key={announcement.id}
                    className={`border-2 rounded-lg p-4 ${
                      isActive
                        ? 'border-blue-300 bg-blue-50'
                        : 'border-gray-200 bg-gray-50 opacity-60'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <span className={`px-3 py-1 rounded-full text-xs font-bold ${
                            announcement.priority === 'critical' ? 'bg-red-500 text-gray-900' :
                            announcement.priority === 'urgent' ? 'bg-orange-500 text-gray-900' :
                            announcement.priority === 'warning' ? 'bg-yellow-500 text-gray-900' :
                            'bg-blue-500 text-gray-900'
                          }`}>
                            {announcement.priority.toUpperCase()}
                          </span>
                          {isActive && (
                            <span className="px-3 py-1 rounded-full text-xs font-bold bg-green-500 text-gray-900">
                              ACTIVE
                            </span>
                          )}
                          {isExpired && (
                            <span className="px-3 py-1 rounded-full text-xs font-bold bg-gray-500 text-gray-900">
                              EXPIRED
                            </span>
                          )}
                        </div>
                        <h3 className="font-bold text-lg text-gray-900 mb-1">{announcement.title}</h3>
                        <p className="text-gray-600 mb-2">{announcement.message}</p>
                        <div className="text-xs text-gray-500">
                          By {announcement.created_by} • {new Date(announcement.created_at).toLocaleString()} •
                          Expires: {new Date(announcement.expires_at).toLocaleString()}
                        </div>
                      </div>
                      <div className="flex gap-2">
                        {isActive && (
                          <button
                            onClick={() => handleDeactivate(announcement.id)}
                            className="p-2 bg-orange-100 hover:bg-orange-200 text-orange-700 rounded-lg transition-colors"
                            title="Deactivate"
                          >
                            <Clock className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          onClick={() => handleDelete(announcement.id)}
                          className="p-2 bg-red-100 hover:bg-red-200 text-red-700 rounded-lg transition-colors"
                          title="Delete"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
