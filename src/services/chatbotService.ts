import { supabase } from '../lib/supabase';

export interface ChatMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

export interface ChatbotSettings {
  is_enabled: boolean;
  openai_api_key: string | null;
  openai_model: string;
  temperature: number;
  system_prompt: string;
  max_tokens: number;
}

export interface ConversationContext {
  conversationId?: string;
  userId?: string;
  sessionId: string;
  userName?: string;
  userEmail?: string;
  orgId?: string;
  metadata?: Record<string, any>;
}

class ChatbotService {
  private settings: ChatbotSettings | null = null;
  private settingsLoadedAt: number = 0;
  private SETTINGS_CACHE_MS = 60000;

  async getSettings(): Promise<ChatbotSettings | null> {
    const now = Date.now();
    if (this.settings && (now - this.settingsLoadedAt) < this.SETTINGS_CACHE_MS) {
      return this.settings;
    }

    const { data, error } = await supabase
      .from('chatbot_settings')
      .select('*')
      .maybeSingle();

    if (error) {
      console.error('Failed to load chatbot settings:', error);
      return null;
    }

    if (!data) {
      console.warn('No chatbot settings found in database');
      return null;
    }

    this.settings = data as ChatbotSettings;
    this.settingsLoadedAt = now;
    return this.settings;
  }

  async isEnabled(): Promise<boolean> {
    const settings = await this.getSettings();
    return settings?.is_enabled ?? false;
  }

  async startConversation(context: ConversationContext): Promise<string | null> {
    const { data, error } = await supabase
      .from('support_conversations')
      .insert({
        user_id: context.userId || null,
        session_id: context.sessionId,
        user_name: context.userName || 'Guest',
        user_email: context.userEmail || null,
        org_id: context.orgId || null,
        status: 'active',
        started_at: new Date().toISOString(),
        last_message_at: new Date().toISOString(),
        message_count: 0,
        metadata: context.metadata || {}
      })
      .select('id')
      .single();

    if (error) {
      console.error('Failed to start conversation:', error);
      return null;
    }

    return data.id;
  }

  async getOrCreateConversation(context: ConversationContext): Promise<string | null> {
    if (context.conversationId) {
      return context.conversationId;
    }

    const { data: existing } = await supabase
      .from('support_conversations')
      .select('id')
      .eq('session_id', context.sessionId)
      .eq('status', 'active')
      .order('started_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (existing) {
      return existing.id;
    }

    return await this.startConversation(context);
  }

  async getConversationHistory(conversationId: string, limit: number = 20): Promise<ChatMessage[]> {
    const { data, error } = await supabase
      .from('support_messages')
      .select('role, content')
      .eq('conversation_id', conversationId)
      .order('timestamp', { ascending: true })
      .limit(limit);

    if (error) {
      console.error('Failed to load conversation history:', error);
      return [];
    }

    return data as ChatMessage[];
  }

  async saveMessage(
    conversationId: string,
    role: 'user' | 'assistant' | 'system',
    content: string,
    tokensUsed: number = 0,
    responseTimeMs: number = 0
  ): Promise<void> {
    await supabase.from('support_messages').insert({
      conversation_id: conversationId,
      role,
      content,
      timestamp: new Date().toISOString(),
      tokens_used: tokensUsed,
      response_time_ms: responseTimeMs
    });

    await supabase
      .from('support_conversations')
      .update({
        last_message_at: new Date().toISOString(),
        message_count: supabase.rpc('increment', { x: 1 })
      })
      .eq('id', conversationId);
  }

  async getKnowledgeBase(): Promise<Array<{ question: string; answer: string; keywords: string[] }>> {
    const { data, error } = await supabase
      .from('chatbot_knowledge_base')
      .select('question, answer, keywords')
      .eq('is_active', true)
      .order('priority', { ascending: false });

    if (error) {
      console.error('Failed to load knowledge base:', error);
      return [];
    }

    return data || [];
  }

  async sendMessage(
    message: string,
    context: ConversationContext
  ): Promise<{ response: string; error?: string }> {
    const settings = await this.getSettings();

    if (!settings?.is_enabled) {
      return {
        response: "I'm currently unavailable. Please check back later or contact hello@scan2tray.com for immediate assistance.",
        error: 'Chatbot is disabled'
      };
    }

    if (!settings.openai_api_key) {
      return {
        response: "I'm having trouble connecting right now. Please contact hello@scan2tray.com for assistance.",
        error: 'No API key configured'
      };
    }

    const conversationId = await this.getOrCreateConversation(context);
    if (!conversationId) {
      return {
        response: "I'm having trouble starting our conversation. Please try again or contact hello@scan2tray.com.",
        error: 'Failed to create conversation'
      };
    }

    await this.saveMessage(conversationId, 'user', message);

    const history = await this.getConversationHistory(conversationId);
    const knowledgeBase = await this.getKnowledgeBase();

    const knowledgeContext = knowledgeBase
      .map(kb => `Q: ${kb.question}\nA: ${kb.answer}`)
      .join('\n\n');

    const messages: ChatMessage[] = [
      {
        role: 'system',
        content: `${settings.system_prompt}\n\n**Knowledge Base:**\n${knowledgeContext}`
      },
      ...history
    ];

    const startTime = Date.now();

    try {
      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${settings.openai_api_key}`
        },
        body: JSON.stringify({
          model: settings.openai_model,
          messages: messages,
          temperature: settings.temperature,
          max_tokens: settings.max_tokens
        })
      });

      const responseTime = Date.now() - startTime;

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        console.error('OpenAI API error:', errorData);

        await this.saveMessage(
          conversationId,
          'assistant',
          "I apologize, but I'm experiencing technical difficulties. Please try again or contact hello@scan2tray.com for immediate assistance.",
          0,
          responseTime
        );

        return {
          response: "I apologize, but I'm experiencing technical difficulties. Please try again or contact hello@scan2tray.com for immediate assistance.",
          error: 'OpenAI API error'
        };
      }

      const data = await response.json();
      const assistantMessage = data.choices[0]?.message?.content || "I'm not sure how to respond to that. Could you rephrase your question?";
      const tokensUsed = data.usage?.total_tokens || 0;

      await this.saveMessage(conversationId, 'assistant', assistantMessage, tokensUsed, responseTime);

      return { response: assistantMessage };
    } catch (error) {
      console.error('Failed to get AI response:', error);

      const fallbackMessage = "I'm having trouble processing your request. Please try again or contact hello@scan2tray.com for assistance.";
      await this.saveMessage(conversationId, 'assistant', fallbackMessage);

      return {
        response: fallbackMessage,
        error: 'Network or processing error'
      };
    }
  }

  async updateSettings(settings: Partial<ChatbotSettings>): Promise<boolean> {
    const { error } = await supabase
      .from('chatbot_settings')
      .update({
        ...settings,
        updated_at: new Date().toISOString()
      })
      .eq('id', (await this.getSettings())?.id);

    if (error) {
      console.error('Failed to update settings:', error);
      return false;
    }

    this.settings = null;
    return true;
  }

  async recordAnalytics(date: Date): Promise<void> {
    const dateStr = date.toISOString().split('T')[0];

    const { data: conversations } = await supabase
      .from('support_conversations')
      .select('id, message_count')
      .gte('started_at', dateStr)
      .lt('started_at', new Date(date.getTime() + 86400000).toISOString());

    const { data: messages } = await supabase
      .from('support_messages')
      .select('tokens_used, response_time_ms')
      .gte('timestamp', dateStr)
      .lt('timestamp', new Date(date.getTime() + 86400000).toISOString());

    if (!conversations || !messages) return;

    const totalConversations = conversations.length;
    const totalMessages = messages.length;
    const avgMessages = totalConversations > 0
      ? conversations.reduce((sum, c) => sum + (c.message_count || 0), 0) / totalConversations
      : 0;
    const totalTokens = messages.reduce((sum, m) => sum + (m.tokens_used || 0), 0);
    const avgResponseTime = totalMessages > 0
      ? messages.reduce((sum, m) => sum + (m.response_time_ms || 0), 0) / totalMessages
      : 0;

    await supabase
      .from('chatbot_analytics')
      .upsert({
        date: dateStr,
        total_conversations: totalConversations,
        total_messages: totalMessages,
        avg_messages_per_conversation: avgMessages,
        total_tokens_used: totalTokens,
        avg_response_time_ms: Math.round(avgResponseTime)
      }, {
        onConflict: 'date'
      });
  }
}

export const chatbotService = new ChatbotService();
