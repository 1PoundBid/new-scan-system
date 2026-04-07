import { useState, useEffect, useRef } from 'react';
import { MessageSquare, Send, X, Minimize2, Loader } from 'lucide-react';
import { chatbotService, ConversationContext } from '../services/chatbotService';
import { useAuth } from '../contexts/AuthContext';
import { useOrganization } from '../contexts/OrganizationContext';

interface Message {
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: Date;
}

interface CustomerChatbotProps {
  variant?: 'landing' | 'authenticated';
}

export default function CustomerChatbot({ variant = 'authenticated' }: CustomerChatbotProps) {
  const { user } = useAuth();
  const { organization } = useOrganization();
  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [isEnabled, setIsEnabled] = useState(true);
  const [sessionId] = useState(() => {
    const stored = sessionStorage.getItem('chatbot_session_id');
    if (stored) return stored;
    const newId = `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    sessionStorage.setItem('chatbot_session_id', newId);
    return newId;
  });
  const [conversationId, setConversationId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    checkChatbotStatus();
  }, []);

  useEffect(() => {
    if (isOpen && messages.length === 0) {
      loadWelcomeMessage();
    }
  }, [isOpen]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const checkChatbotStatus = async () => {
    const enabled = await chatbotService.isEnabled();
    setIsEnabled(enabled);
  };

  const loadWelcomeMessage = () => {
    const welcomeMessage = variant === 'landing'
      ? "Hi! I'm here to help you learn about Scan2Tray. Ask me anything about our features, pricing, or how we can help streamline your Whatnot order management!"
      : `Hi${user ? ` ${user.email?.split('@')[0]}` : ''}! I'm your Scan2Tray assistant. How can I help you today?`;

    setMessages([{
      role: 'assistant',
      content: welcomeMessage,
      timestamp: new Date()
    }]);
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleSendMessage = async () => {
    if (!inputText.trim() || isSending || !isEnabled) return;

    const userMessage: Message = {
      role: 'user',
      content: inputText.trim(),
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);
    setInputText('');
    setIsSending(true);

    const context: ConversationContext = {
      conversationId: conversationId || undefined,
      sessionId,
      userId: user?.id,
      userName: user?.email?.split('@')[0] || 'Guest',
      userEmail: user?.email,
      orgId: organization?.id,
      metadata: {
        variant,
        page: window.location.pathname,
        subscriptionStatus: organization ? 'active' : 'none'
      }
    };

    try {
      const result = await chatbotService.sendMessage(inputText.trim(), context);

      if (!conversationId && context.conversationId) {
        setConversationId(context.conversationId);
      }

      const assistantMessage: Message = {
        role: 'assistant',
        content: result.response,
        timestamp: new Date()
      };

      setMessages(prev => [...prev, assistantMessage]);
    } catch (error) {
      console.error('Failed to send message:', error);
      const errorMessage: Message = {
        role: 'assistant',
        content: "I'm sorry, I'm having trouble responding right now. Please try again or contact hello@scan2tray.com.",
        timestamp: new Date()
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsSending(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  if (!isEnabled) {
    return null;
  }

  if (isMinimized) {
    return (
      <div className="fixed bottom-6 right-6 z-50">
        <button
          onClick={() => setIsMinimized(false)}
          className="bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white rounded-full p-4 shadow-lg transition-all hover:scale-105"
          aria-label="Open chat"
        >
          <MessageSquare className="w-6 h-6" />
        </button>
      </div>
    );
  }

  if (!isOpen) {
    return (
      <div className="fixed bottom-6 right-6 z-50">
        <button
          onClick={() => setIsOpen(true)}
          className="bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white rounded-full p-4 shadow-lg transition-all hover:scale-105 flex items-center gap-3"
          aria-label="Open chat"
        >
          <MessageSquare className="w-6 h-6" />
          <span className="font-semibold text-sm pr-2">Need Help?</span>
        </button>
      </div>
    );
  }

  return (
    <div className="fixed bottom-6 right-6 z-50 w-96 max-w-[calc(100vw-3rem)] h-[600px] max-h-[calc(100vh-3rem)] bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden border-2 border-blue-200">
      <div className="bg-gradient-to-r from-blue-600 to-blue-700 text-white px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="bg-white/20 rounded-full p-2">
            <MessageSquare className="w-5 h-5" />
          </div>
          <div>
            <div className="font-bold text-lg">Scan2Tray Assistant</div>
            <div className="text-xs opacity-90">Here to help</div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsMinimized(true)}
            className="p-2 hover:bg-white/20 rounded-lg transition-colors"
            title="Minimize"
            aria-label="Minimize chat"
          >
            <Minimize2 className="w-4 h-4" />
          </button>
          <button
            onClick={() => setIsOpen(false)}
            className="p-2 hover:bg-white/20 rounded-lg transition-colors"
            title="Close"
            aria-label="Close chat"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-gradient-to-b from-blue-50 to-white">
        {messages.map((message, index) => {
          const isUser = message.role === 'user';

          return (
            <div
              key={index}
              className={`flex ${isUser ? 'justify-end' : 'justify-start'} animate-fadeIn`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-3 ${
                  isUser
                    ? 'bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-br-sm'
                    : 'bg-white text-gray-900 border border-gray-200 shadow-sm rounded-bl-sm'
                }`}
              >
                {!isUser && (
                  <div className="flex items-center gap-2 mb-2">
                    <div className="w-6 h-6 bg-blue-100 rounded-full flex items-center justify-center">
                      <MessageSquare className="w-3 h-3 text-blue-600" />
                    </div>
                    <span className="text-xs font-semibold text-blue-600">Assistant</span>
                  </div>
                )}
                <div className={`text-sm leading-relaxed whitespace-pre-wrap ${isUser ? 'text-white' : 'text-gray-800'}`}>
                  {message.content}
                </div>
                <div className={`text-xs mt-2 ${isUser ? 'text-blue-100' : 'text-gray-500'}`}>
                  {message.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </div>
              </div>
            </div>
          );
        })}

        {isSending && (
          <div className="flex justify-start animate-fadeIn">
            <div className="max-w-[85%] rounded-2xl px-4 py-3 bg-white text-gray-900 border border-gray-200 shadow-sm rounded-bl-sm">
              <div className="flex items-center gap-2 mb-2">
                <div className="w-6 h-6 bg-blue-100 rounded-full flex items-center justify-center">
                  <MessageSquare className="w-3 h-3 text-blue-600" />
                </div>
                <span className="text-xs font-semibold text-blue-600">Assistant</span>
              </div>
              <div className="flex items-center gap-2 text-sm text-gray-600">
                <Loader className="w-4 h-4 animate-spin" />
                <span>Thinking...</span>
              </div>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      <div className="border-t border-gray-200 p-4 bg-white">
        <div className="flex gap-2">
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder="Type your message..."
            disabled={isSending}
            className="flex-1 px-4 py-3 border-2 border-gray-300 rounded-xl focus:border-blue-500 focus:outline-none text-sm disabled:bg-gray-100 disabled:cursor-not-allowed transition-colors"
          />
          <button
            onClick={handleSendMessage}
            disabled={!inputText.trim() || isSending}
            className="px-5 py-3 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white rounded-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:from-blue-600 disabled:hover:to-blue-700 shadow-md hover:shadow-lg"
            aria-label="Send message"
          >
            {isSending ? (
              <Loader className="w-5 h-5 animate-spin" />
            ) : (
              <Send className="w-5 h-5" />
            )}
          </button>
        </div>

        <div className="mt-3 text-center">
          <p className="text-xs text-gray-500">
            Powered by AI • For urgent issues: <a href="mailto:hello@scan2tray.com" className="text-blue-600 hover:underline">hello@scan2tray.com</a>
          </p>
        </div>
      </div>
    </div>
  );
}
