export interface WhatnotMessage {
  id: string;
  message_id: string;
  customer_name: string;
  message_text: string;
  timestamp: string;
  status: 'pending' | 'auto_replied' | 'manual_review' | 'manually_replied';
  category?: 'simple' | 'complex' | 'unclear';
  auto_reply?: string;
  created_at: string;
  updated_at: string;
}

export interface WhatnotReply {
  id: string;
  message_id: string;
  reply_text: string;
  sent_by: 'AI' | 'Manual';
  sent_at: string;
  created_at: string;
}

export interface WhatnotLog {
  id: string;
  job_type: 'message_check' | 'auto_reply' | 'manual_reply';
  run_time: string;
  messages_found: number;
  replies_sent: number;
  errors?: string;
  created_at: string;
}

export interface WhatnotSettings {
  id: string;
  key: string;
  value: string;
  updated_at: string;
  created_at: string;
}
