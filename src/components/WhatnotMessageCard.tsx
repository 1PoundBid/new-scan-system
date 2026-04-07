import { useState } from 'react';
import { MessageSquare, Send, CheckCircle, AlertTriangle, Clock, User, RefreshCw } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { WhatnotMessage } from '../types/whatnot';
import { useOrganization } from '../contexts/OrganizationContext';

interface WhatnotMessageCardProps {
  message: WhatnotMessage;
  onReplySuccess: () => void;
}

export default function WhatnotMessageCard({ message, onReplySuccess }: WhatnotMessageCardProps) {
  const { organization } = useOrganization();
  const [replyText, setReplyText] = useState('');
  const [sending, setSending] = useState(false);
  const [showReplyBox, setShowReplyBox] = useState(false);

  const handleManualReply = async () => {
    if (!replyText.trim()) return;

    setSending(true);
    try {
      const apiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/whatnot-send-reply`;
      const headers = {
        'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
      };

      const response = await fetch(apiUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          messageId: message.id,
          replyText: replyText.trim(),
        }),
      });

      if (response.ok) {
        await supabase
          .from('whatnot_messages')
          .update({ status: 'manually_replied', updated_at: new Date().toISOString() })
          .eq('id', message.id);

        if (organization?.id) {
          await supabase
            .from('whatnot_replies')
            .insert({
              message_id: message.id,
              reply_text: replyText.trim(),
              sent_by: 'Manual',
              org_id: organization.id,
            });
        }

        setReplyText('');
        setShowReplyBox(false);
        onReplySuccess();
      } else {
        alert('Failed to send reply. Please try again.');
      }
    } catch (error) {
      console.error('Error sending reply:', error);
      alert('Error sending reply. Please try again.');
    } finally {
      setSending(false);
    }
  };

  const getStatusBadge = () => {
    switch (message.status) {
      case 'pending':
        return (
          <span className="inline-flex items-center gap-1 px-3 py-1 bg-yellow-100 text-yellow-800 rounded-full text-xs font-semibold">
            <Clock className="w-3 h-3" />
            Pending
          </span>
        );
      case 'auto_replied':
        return (
          <span className="inline-flex items-center gap-1 px-3 py-1 bg-green-100 text-green-800 rounded-full text-xs font-semibold">
            <CheckCircle className="w-3 h-3" />
            Auto-Replied
          </span>
        );
      case 'manual_review':
        return (
          <span className="inline-flex items-center gap-1 px-3 py-1 bg-red-100 text-red-800 rounded-full text-xs font-semibold">
            <AlertTriangle className="w-3 h-3" />
            Manual Review
          </span>
        );
      case 'manually_replied':
        return (
          <span className="inline-flex items-center gap-1 px-3 py-1 bg-blue-100 text-blue-800 rounded-full text-xs font-semibold">
            <CheckCircle className="w-3 h-3" />
            Manually Replied
          </span>
        );
      default:
        return null;
    }
  };

  const getCategoryBadge = () => {
    if (!message.category) return null;

    const colors = {
      simple: 'bg-blue-50 text-blue-700 border-blue-200',
      complex: 'bg-orange-50 text-orange-700 border-orange-200',
      unclear: 'bg-gray-50 text-gray-700 border-gray-200',
    };

    return (
      <span className={`px-2 py-1 rounded border text-xs font-medium ${colors[message.category]}`}>
        {message.category.charAt(0).toUpperCase() + message.category.slice(1)}
      </span>
    );
  };

  const formatTimestamp = (timestamp: string) => {
    const date = new Date(timestamp);
    return date.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
  };

  return (
    <div className="bg-white border border-gray-200 rounded-lg p-5 hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
            <User className="w-5 h-5 text-blue-600" />
          </div>
          <div>
            <p className="font-semibold text-gray-900">{message.customer_name}</p>
            <p className="text-xs text-gray-500">{formatTimestamp(message.timestamp)}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {getCategoryBadge()}
          {getStatusBadge()}
        </div>
      </div>

      <div className="mb-4">
        <div className="flex items-start gap-2 mb-3">
          <MessageSquare className="w-5 h-5 text-gray-400 flex-shrink-0 mt-0.5" />
          <p className="text-gray-700 leading-relaxed">{message.message_text}</p>
        </div>

        {message.auto_reply && (
          <div className="mt-3 pl-7">
            <div className="bg-green-50 border-l-4 border-green-500 rounded-r-lg p-3">
              <p className="text-xs font-semibold text-green-800 mb-1">AI Reply:</p>
              <p className="text-sm text-green-900">{message.auto_reply}</p>
            </div>
          </div>
        )}
      </div>

      {message.status === 'manual_review' && (
        <div>
          {!showReplyBox ? (
            <button
              onClick={() => setShowReplyBox(true)}
              className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white rounded-lg font-semibold transition-colors"
            >
              <Send className="w-4 h-4" />
              Reply Manually
            </button>
          ) : (
            <div className="space-y-3">
              <textarea
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder="Type your reply..."
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none resize-none"
                rows={3}
                disabled={sending}
              />
              <div className="flex gap-2">
                <button
                  onClick={handleManualReply}
                  disabled={sending || !replyText.trim()}
                  className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white rounded-lg font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {sending ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      Sending...
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      Send Reply
                    </>
                  )}
                </button>
                <button
                  onClick={() => {
                    setShowReplyBox(false);
                    setReplyText('');
                  }}
                  disabled={sending}
                  className="px-4 py-2 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded-lg font-semibold transition-colors disabled:opacity-50"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
