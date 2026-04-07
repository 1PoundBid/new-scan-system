import { useState, useEffect } from 'react';
import { Monitor, Smartphone, Tablet, MapPin, Clock, XCircle, CheckCircle } from 'lucide-react';
import { supabase } from '../lib/supabase';

interface UserSession {
  id: string;
  device_name: string | null;
  device_type: string | null;
  browser: string | null;
  os: string | null;
  ip_address: string | null;
  last_activity: string;
  created_at: string;
  is_active: boolean;
}

export default function SessionManagement() {
  const [sessions, setSessions] = useState<UserSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [revoking, setRevoking] = useState<string | null>(null);

  useEffect(() => {
    loadSessions();
  }, []);

  const loadSessions = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error } = await supabase
        .from('user_sessions')
        .select('*')
        .eq('user_id', user.id)
        .eq('is_active', true)
        .order('last_activity', { ascending: false });

      if (error) throw error;
      setSessions(data || []);
    } catch (err: any) {
      console.error('Error loading sessions:', err);
    } finally {
      setLoading(false);
    }
  };

  const revokeSession = async (sessionId: string) => {
    if (!confirm('Are you sure you want to revoke this session? You will be logged out on that device.')) {
      return;
    }

    try {
      setRevoking(sessionId);

      const { error } = await supabase
        .from('user_sessions')
        .update({
          is_active: false,
          revoked_at: new Date().toISOString(),
          revoked_reason: 'Manually revoked by user',
        })
        .eq('id', sessionId);

      if (error) throw error;

      await loadSessions();
    } catch (err: any) {
      console.error('Error revoking session:', err);
      alert('Failed to revoke session');
    } finally {
      setRevoking(null);
    }
  };

  const getDeviceIcon = (deviceType: string | null) => {
    switch (deviceType?.toLowerCase()) {
      case 'mobile':
        return <Smartphone className="w-6 h-6 text-blue-600" />;
      case 'tablet':
        return <Tablet className="w-6 h-6 text-blue-600" />;
      default:
        return <Monitor className="w-6 h-6 text-blue-600" />;
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);

    if (diffMins < 5) return 'Active now';
    if (diffMins < 60) return `${diffMins} minutes ago`;
    if (diffHours < 24) return `${diffHours} hours ago`;
    if (diffDays < 7) return `${diffDays} days ago`;
    return date.toLocaleDateString();
  };

  if (loading) {
    return (
      <div className="bg-white rounded-lg shadow p-6">
        <div className="text-gray-500">Loading sessions...</div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow">
      <div className="p-6 border-b border-gray-200">
        <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
          <Monitor className="w-6 h-6" />
          Active Sessions
        </h2>
        <p className="text-sm text-gray-600 mt-1">
          Manage devices and locations where you're signed in
        </p>
      </div>

      <div className="p-6">
        {sessions.length === 0 ? (
          <div className="text-center py-12">
            <Monitor className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-gray-900 mb-2">No Active Sessions</h3>
            <p className="text-gray-600">You don't have any active sessions</p>
          </div>
        ) : (
          <div className="space-y-4">
            {sessions.map((session) => (
              <div
                key={session.id}
                className="border border-gray-200 rounded-lg p-4 hover:border-gray-300 transition-colors"
              >
                <div className="flex items-start gap-4">
                  <div className="flex-shrink-0">{getDeviceIcon(session.device_type)}</div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-4 mb-2">
                      <div>
                        <h3 className="font-semibold text-gray-900">
                          {session.device_name || session.browser || 'Unknown Device'}
                        </h3>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-green-100 text-green-800 text-xs font-medium rounded-full">
                            <CheckCircle className="w-3 h-3" />
                            Active
                          </span>
                        </div>
                      </div>

                      <button
                        onClick={() => revokeSession(session.id)}
                        disabled={revoking === session.id}
                        className="flex items-center gap-1 px-3 py-1.5 text-sm text-red-600 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-50"
                      >
                        <XCircle className="w-4 h-4" />
                        {revoking === session.id ? 'Revoking...' : 'Revoke'}
                      </button>
                    </div>

                    <div className="space-y-1 text-sm text-gray-600">
                      {session.os && (
                        <div className="flex items-center gap-2">
                          <Monitor className="w-4 h-4" />
                          <span>
                            {session.os}
                            {session.browser && ` • ${session.browser}`}
                          </span>
                        </div>
                      )}

                      {session.ip_address && (
                        <div className="flex items-center gap-2">
                          <MapPin className="w-4 h-4" />
                          <span>{session.ip_address}</span>
                        </div>
                      )}

                      <div className="flex items-center gap-2">
                        <Clock className="w-4 h-4" />
                        <span>Last activity: {formatDate(session.last_activity)}</span>
                      </div>

                      <div className="text-xs text-gray-500">
                        Signed in {formatDate(session.created_at)}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {sessions.length > 1 && (
          <div className="mt-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
            <p className="text-sm text-blue-900">
              <strong>Tip:</strong> If you see a session you don't recognize, revoke it immediately
              and change your password.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
