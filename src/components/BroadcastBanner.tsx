import { useEffect, useState } from 'react';
import { AlertCircle, AlertTriangle, Info, X, Zap } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useOrganization } from '../contexts/OrganizationContext';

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

export default function BroadcastBanner() {
  const { organization } = useOrganization();
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!organization) return;

    loadAnnouncements();

    const subscription = supabase
      .channel('broadcast_announcements_changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'broadcast_announcements' }, () => {
        loadAnnouncements();
      })
      .subscribe();

    const interval = setInterval(() => {
      checkExpiredAnnouncements();
    }, 60000);

    return () => {
      subscription.unsubscribe();
      clearInterval(interval);
    };
  }, [organization]);

  const loadAnnouncements = async () => {
    if (!organization) return;

    const now = new Date().toISOString();
    const { data } = await supabase
      .from('broadcast_announcements')
      .select('*')
      .eq('org_id', organization.id)
      .eq('is_active', true)
      .gt('expires_at', now)
      .order('created_at', { ascending: false });

    if (data) {
      setAnnouncements(data);
      playNotificationSound(data);
    }
  };

  const checkExpiredAnnouncements = async () => {
    if (!organization) return;

    const now = new Date().toISOString();
    await supabase
      .from('broadcast_announcements')
      .update({ is_active: false })
      .eq('org_id', organization.id)
      .lt('expires_at', now)
      .eq('is_active', true);
  };

  const playNotificationSound = (newAnnouncements: Announcement[]) => {
    const hasUrgent = newAnnouncements.some(a =>
      (a.priority === 'urgent' || a.priority === 'critical') &&
      !dismissedIds.has(a.id)
    );

    if (hasUrgent) {
      const audio = new Audio('data:audio/wav;base64,UklGRnoGAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQoGAACBhYqFbF1fdJivrJBhNjVgodDbq2EcBj+a2/LDciUFLIHO8tiJNwgZaLvt559NEAxQp+PwtmMcBjiR1/LMeSwFJHfH8N2QQAoUXrTp66hVFApGn+DyvmwhBSuBzvLZiTYIGmi78OScTgwMUKjh8LVeGAU7k9XyyHUpBiR3x/DdkEAKFF606OuoVRQKRp/g8r5sIQUrgc7y2Yk2CBlou/DlnE4MDFCo4fC1XhgFO5PV8sh1KQYkd8fw3ZBAChRdtOjrqFUUCkaf4PK+bCEFK4HO8tmJNggaaLvw5ZxODAxQqOHwtV4YBTuT1fLIdSkGJHfH8N2QQAoUXbTo66hVFApGn+DyvmwhBSuBzvLZiTYIGmi78OWcTgwMUKjh8LVeGAU7k9XyyHUpBiR3x/DdkEAKFF206OuoVRQKRp/g8r5sIQUrgc7y2Yk2CBpou/DlnE4MDFCo4fC1XhgFO5PV8sh1KQYkd8fw3ZBAChRdtOjrqFUUCkaf4PK+bCEFK4HO8tmJNggaaLvw5ZxODAxQqOHwtV4YBTuT1fLIdSkGJHfH8N2QQAoUXbTo66hVFApGn+DyvmwhBSuBzvLZiTYIGmi78OWcTgwMUKjh8LVeGAU7k9XyyHUpBiR3x/DdkEAKFF206OuoVRQKRp/g8r5sIQUrgc7y2Yk2CBpou/DlnE4=');
      audio.play().catch(() => {});
    }
  };

  const handleDismiss = async (id: string) => {
    setDismissedIds(prev => new Set(prev).add(id));

    const userName = localStorage.getItem('warehouse_user_name') || 'anonymous';
    await supabase.from('announcement_receipts').insert({
      announcement_id: id,
      user_name: userName
    });
  };

  const getPriorityStyles = (priority: string) => {
    switch (priority) {
      case 'critical':
        return {
          bg: 'bg-red-600',
          border: 'border-red-700',
          icon: Zap,
          animate: 'animate-pulse'
        };
      case 'urgent':
        return {
          bg: 'bg-orange-500',
          border: 'border-orange-600',
          icon: AlertTriangle,
          animate: ''
        };
      case 'warning':
        return {
          bg: 'bg-yellow-500',
          border: 'border-yellow-600',
          icon: AlertCircle,
          animate: ''
        };
      default:
        return {
          bg: 'bg-blue-500',
          border: 'border-blue-600',
          icon: Info,
          animate: ''
        };
    }
  };

  const activeAnnouncements = announcements.filter(a => !dismissedIds.has(a.id));

  if (activeAnnouncements.length === 0) return null;

  return (
    <div className="fixed top-0 left-0 right-0 z-50">
      {activeAnnouncements.map((announcement) => {
        const styles = getPriorityStyles(announcement.priority);
        const Icon = styles.icon;

        return (
          <div
            key={announcement.id}
            className={`${styles.bg} border-b-4 ${styles.border} text-white shadow-lg ${styles.animate}`}
          >
            <div className="max-w-7xl mx-auto px-4 py-3">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 flex-1">
                  <Icon className="w-6 h-6 flex-shrink-0" />
                  <div className="flex-1">
                    <div className="font-bold text-lg">{announcement.title}</div>
                    <div className="text-sm opacity-90">{announcement.message}</div>
                  </div>
                </div>
                <button
                  onClick={() => handleDismiss(announcement.id)}
                  className="p-2 hover:bg-white/20 rounded-lg transition-colors flex-shrink-0"
                  title="Dismiss announcement"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
