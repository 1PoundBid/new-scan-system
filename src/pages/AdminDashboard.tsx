import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import { Shield, Users, CreditCard, TrendingUp, Database, Activity, Settings, MessageSquare } from 'lucide-react';
import CustomerAccounts from '../components/admin/CustomerAccounts';
import SystemAnalytics from '../components/admin/SystemAnalytics';
import SubscriptionManagement from '../components/admin/SubscriptionManagement';
import SuperAdminManagement from '../components/admin/SuperAdminManagement';
import ChatbotSettings from '../components/admin/ChatbotSettings';

type AdminView = 'overview' | 'customers' | 'subscriptions' | 'analytics' | 'admins' | 'chatbot';

export default function AdminDashboard() {
  const { user, isSuperAdmin, loading } = useAuth();
  const navigate = useNavigate();
  const [activeView, setActiveView] = useState<AdminView>('overview');

  const isAuthenticated = sessionStorage.getItem('admin_authenticated') === 'true';

  useEffect(() => {
    if (!isAuthenticated) {
      navigate('/admin/login');
    }
  }, [isAuthenticated, navigate]);

  if (!isAuthenticated) {
    return null;
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <div className="text-lg text-gray-600">Loading...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Shield className="w-8 h-8 text-blue-600" />
              <div>
                <h1 className="text-2xl font-bold text-gray-900">Admin Dashboard</h1>
                <p className="text-sm text-gray-500">Platform-wide management and analytics</p>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <button
                onClick={() => navigate('/admin/settings')}
                className="flex items-center gap-2 text-sm text-gray-600 hover:text-gray-900"
              >
                <Settings className="w-4 h-4" />
                Settings
              </button>
              <button
                onClick={() => navigate('/')}
                className="text-sm text-gray-600 hover:text-gray-900"
              >
                Back to App
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <nav className="flex space-x-8" aria-label="Tabs">
            <button
              onClick={() => setActiveView('overview')}
              className={`py-4 px-1 border-b-2 font-medium text-sm ${
                activeView === 'overview'
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4" />
                Overview
              </div>
            </button>
            <button
              onClick={() => setActiveView('customers')}
              className={`py-4 px-1 border-b-2 font-medium text-sm ${
                activeView === 'customers'
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4" />
                All Customers
              </div>
            </button>
            <button
              onClick={() => setActiveView('subscriptions')}
              className={`py-4 px-1 border-b-2 font-medium text-sm ${
                activeView === 'subscriptions'
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              <div className="flex items-center gap-2">
                <CreditCard className="w-4 h-4" />
                Subscriptions
              </div>
            </button>
            <button
              onClick={() => setActiveView('analytics')}
              className={`py-4 px-1 border-b-2 font-medium text-sm ${
                activeView === 'analytics'
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4" />
                Analytics
              </div>
            </button>
            <button
              onClick={() => setActiveView('admins')}
              className={`py-4 px-1 border-b-2 font-medium text-sm ${
                activeView === 'admins'
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4" />
                Super Admins
              </div>
            </button>
            <button
              onClick={() => setActiveView('chatbot')}
              className={`py-4 px-1 border-b-2 font-medium text-sm ${
                activeView === 'chatbot'
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              <div className="flex items-center gap-2">
                <MessageSquare className="w-4 h-4" />
                Chatbot
              </div>
            </button>
          </nav>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {activeView === 'overview' && (
          <div className="space-y-6">
            <SystemAnalytics />
          </div>
        )}
        {activeView === 'customers' && <CustomerAccounts />}
        {activeView === 'subscriptions' && <SubscriptionManagement />}
        {activeView === 'analytics' && <SystemAnalytics detailed />}
        {activeView === 'admins' && <SuperAdminManagement />}
        {activeView === 'chatbot' && <ChatbotSettings />}
      </div>
    </div>
  );
}
