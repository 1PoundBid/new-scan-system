import { useState, useEffect } from 'react';
import { Settings, Lightbulb, RotateCcw, Save, ArrowLeft, Loader } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useHelpTips } from '../contexts/HelpTipsContext';
import { useAuth } from '../contexts/AuthContext';

export default function UserSettings() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { isEnabled, userPreferences, loading, toggleHelpTips, resetTutorial } = useHelpTips();
  const [localEnabled, setLocalEnabled] = useState(isEnabled);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');

  useEffect(() => {
    setLocalEnabled(isEnabled);
  }, [isEnabled]);

  const handleToggleHelpTips = async () => {
    setSaving(true);
    setSuccessMessage('');

    const newValue = !localEnabled;
    setLocalEnabled(newValue);

    await toggleHelpTips(newValue);

    setSuccessMessage(
      newValue
        ? 'Help mode has been enabled. Hover over any part of the system for 5 seconds to hear a voice explanation.'
        : 'Help mode has been disabled. Hover assistance and voice explanations are turned off.'
    );

    setSaving(false);

    setTimeout(() => {
      setSuccessMessage('');
    }, 5000);
  };

  const handleResetTutorial = async () => {
    if (!confirm('This will reset all dismissed help tips and show them again. Continue?')) {
      return;
    }

    setResetting(true);
    setSuccessMessage('');

    await resetTutorial();

    setSuccessMessage('Tutorial has been reset! All help tips will appear again.');

    setResetting(false);

    setTimeout(() => {
      setSuccessMessage('');
    }, 5000);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <Loader className="w-12 h-12 mx-auto mb-4 text-blue-600 animate-spin" />
          <p className="text-gray-600">Loading settings...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    navigate('/login');
    return null;
  }

  const dismissedTipsCount = userPreferences?.dismissed_tips?.length || 0;
  const tutorialCompleted = userPreferences?.tutorial_completed || false;

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Settings className="w-8 h-8 text-blue-600" />
              <div>
                <h1 className="text-2xl font-bold text-gray-900">User Settings</h1>
                <p className="text-sm text-gray-500">Manage your preferences and tutorial settings</p>
              </div>
            </div>
            <button
              onClick={() => navigate(-1)}
              className="flex items-center gap-2 text-sm text-gray-600 hover:text-gray-900 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              Back
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {successMessage && (
          <div className="mb-6 bg-green-50 border-2 border-green-200 rounded-xl p-4 animate-fade-in">
            <p className="text-sm text-green-700 font-medium">{successMessage}</p>
          </div>
        )}

        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          <div className="bg-gradient-to-r from-blue-600 to-blue-700 px-6 py-4">
            <div className="flex items-center gap-3">
              <Lightbulb className="w-6 h-6 text-white" />
              <h2 className="text-xl font-bold text-white">Tutorial and Help Tips</h2>
            </div>
          </div>

          <div className="p-6 space-y-6">
            <div className="flex items-start justify-between gap-4 p-4 bg-blue-50 border-2 border-blue-200 rounded-lg help-tips-toggle">
              <div className="flex-1">
                <h3 className="text-lg font-bold text-gray-900 mb-2">Enable Help Mode</h3>
                <p className="text-sm text-gray-700 leading-relaxed mb-3">
                  When enabled, hover your mouse over any part of the dashboard for 5 seconds to hear
                  a voice explanation of what that element does. This provides instant, contextual help
                  exactly when you need it.
                </p>
                <div className="flex items-center gap-2 text-sm text-gray-600">
                  <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                  <span>Hover over buttons, stats, or sections for 5 seconds</span>
                </div>
                <div className="flex items-center gap-2 text-sm text-gray-600 mt-1">
                  <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                  <span>Voice explanation will automatically play after hovering</span>
                </div>
                <div className="flex items-center gap-2 text-sm text-gray-600 mt-1">
                  <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                  <span>Move your mouse away to cancel before 5 seconds</span>
                </div>
              </div>

              <button
                onClick={handleToggleHelpTips}
                disabled={saving}
                className={`relative inline-flex h-8 w-14 items-center rounded-full transition-all duration-300 ${
                  localEnabled ? 'bg-blue-600' : 'bg-gray-400'
                } ${saving ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'} flex-shrink-0`}
                aria-label="Toggle help tips"
              >
                <span
                  className={`inline-block h-6 w-6 transform rounded-full bg-white transition-transform duration-300 shadow-md ${
                    localEnabled ? 'translate-x-7' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            <div className="border-t border-gray-200 pt-6">
              <h3 className="text-lg font-bold text-gray-900 mb-4">Tutorial Status</h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
                <div className="bg-gradient-to-br from-gray-50 to-gray-100 border-2 border-gray-200 rounded-lg p-4">
                  <div className="text-sm text-gray-600 mb-1">Help Tips Status</div>
                  <div className={`text-2xl font-bold ${localEnabled ? 'text-green-600' : 'text-gray-400'}`}>
                    {localEnabled ? 'Enabled' : 'Disabled'}
                  </div>
                </div>

                <div className="bg-gradient-to-br from-gray-50 to-gray-100 border-2 border-gray-200 rounded-lg p-4">
                  <div className="text-sm text-gray-600 mb-1">Dismissed Tips</div>
                  <div className="text-2xl font-bold text-gray-900">{dismissedTipsCount}</div>
                </div>
              </div>

              <div className="bg-amber-50 border-2 border-amber-200 rounded-lg p-4 mb-4">
                <div className="flex items-start gap-3">
                  <RotateCcw className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <h4 className="font-semibold text-gray-900 mb-1">Reset Tutorial</h4>
                    <p className="text-sm text-gray-700 mb-3">
                      This will clear all dismissed tips and show them again from the beginning. Use this
                      if you want to review the tutorial or if you accidentally dismissed important tips.
                    </p>
                    <button
                      onClick={handleResetTutorial}
                      disabled={resetting || dismissedTipsCount === 0}
                      className={`flex items-center gap-2 px-4 py-2 rounded-lg font-semibold transition-all text-sm ${
                        resetting || dismissedTipsCount === 0
                          ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                          : 'bg-amber-600 text-white hover:bg-amber-700 shadow-md hover:shadow-lg'
                      }`}
                    >
                      <RotateCcw className={`w-4 h-4 ${resetting ? 'animate-spin' : ''}`} />
                      {resetting ? 'Resetting...' : 'Reset Tutorial'}
                    </button>
                    {dismissedTipsCount === 0 && (
                      <p className="text-xs text-gray-600 mt-2">No dismissed tips to reset</p>
                    )}
                  </div>
                </div>
              </div>

              <div className="bg-blue-50 border-2 border-blue-200 rounded-lg p-4">
                <h4 className="font-semibold text-gray-900 mb-2">About Help Mode</h4>
                <ul className="space-y-2 text-sm text-gray-700">
                  <li className="flex items-start gap-2">
                    <span className="text-blue-600 font-bold mt-0.5">•</span>
                    <span>Hover over any dashboard element for 5 seconds to hear its explanation</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-blue-600 font-bold mt-0.5">•</span>
                    <span>A blue outline appears around elements when help mode is active</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-blue-600 font-bold mt-0.5">•</span>
                    <span>Progress indicator shows how long until explanation plays</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-blue-600 font-bold mt-0.5">•</span>
                    <span>Works on dashboard buttons, statistics cards, and major sections</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-blue-600 font-bold mt-0.5">•</span>
                    <span>You have full control to enable or disable at any time</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes fade-in {
          from {
            opacity: 0;
            transform: translateY(-10px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        .animate-fade-in {
          animation: fade-in 0.3s ease-out;
        }
      `}</style>
    </div>
  );
}
