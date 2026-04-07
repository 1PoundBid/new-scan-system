import { useState, useEffect } from 'react';
import { Cookie, X, Settings } from 'lucide-react';
import { Link } from 'react-router-dom';

interface CookiePreferences {
  essential: boolean;
  functional: boolean;
  analytics: boolean;
  performance: boolean;
}

export default function CookieConsent() {
  const [showBanner, setShowBanner] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [preferences, setPreferences] = useState<CookiePreferences>({
    essential: true,
    functional: true,
    analytics: true,
    performance: true,
  });

  useEffect(() => {
    const consent = localStorage.getItem('cookieConsent');
    if (!consent) {
      setTimeout(() => setShowBanner(true), 1000);
    } else {
      try {
        const saved = JSON.parse(consent);
        setPreferences(saved.preferences || preferences);
      } catch (e) {
        console.error('Failed to parse cookie consent');
      }
    }
  }, []);

  const saveConsent = (prefs: CookiePreferences) => {
    const consent = {
      timestamp: new Date().toISOString(),
      preferences: prefs,
    };
    localStorage.setItem('cookieConsent', JSON.stringify(consent));

    if (!prefs.analytics) {
      console.log('[Cookies] Analytics disabled');
    }
    if (!prefs.performance) {
      console.log('[Cookies] Performance tracking disabled');
    }

    setShowBanner(false);
    setShowSettings(false);
  };

  const acceptAll = () => {
    const allAccepted = {
      essential: true,
      functional: true,
      analytics: true,
      performance: true,
    };
    saveConsent(allAccepted);
  };

  const acceptEssentialOnly = () => {
    const essentialOnly = {
      essential: true,
      functional: false,
      analytics: false,
      performance: false,
    };
    saveConsent(essentialOnly);
  };

  const saveCustomPreferences = () => {
    saveConsent(preferences);
  };

  const togglePreference = (key: keyof CookiePreferences) => {
    if (key === 'essential') return;
    setPreferences(prev => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  if (!showBanner) return null;

  return (
    <>
      <div className="fixed inset-0 bg-black bg-opacity-50 z-40 transition-opacity"
           style={{ display: showBanner ? 'block' : 'none' }} />

      <div className="fixed bottom-0 left-0 right-0 z-50 transform transition-transform duration-300"
           style={{ transform: showBanner ? 'translateY(0)' : 'translateY(100%)' }}>
        <div className="bg-white border-t-4 border-blue-600 shadow-2xl">
          <div className="max-w-6xl mx-auto px-6 py-6">
            {!showSettings ? (
              <>
                <div className="flex items-start gap-4">
                  <div className="flex-shrink-0">
                    <Cookie className="w-8 h-8 text-blue-600" />
                  </div>

                  <div className="flex-1">
                    <h3 className="text-xl font-bold text-gray-900 mb-2">
                      We Value Your Privacy
                    </h3>
                    <p className="text-gray-700 leading-relaxed mb-4">
                      We use cookies to enhance your experience, analyze site usage, and assist in our marketing efforts.
                      By clicking "Accept All", you consent to our use of cookies. You can customize your preferences or
                      accept only essential cookies.
                    </p>
                    <p className="text-sm text-gray-600 mb-4">
                      Read our{' '}
                      <Link to="/privacy" className="text-blue-600 hover:text-blue-700 underline">
                        Privacy Policy
                      </Link>
                      {' '}and{' '}
                      <Link to="/terms" className="text-blue-600 hover:text-blue-700 underline">
                        Terms of Service
                      </Link>
                      {' '}for more information.
                    </p>

                    <div className="flex flex-wrap gap-3">
                      <button
                        onClick={acceptAll}
                        className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold transition-colors"
                      >
                        Accept All Cookies
                      </button>
                      <button
                        onClick={acceptEssentialOnly}
                        className="px-6 py-2.5 bg-gray-200 hover:bg-gray-300 text-gray-900 rounded-lg font-semibold transition-colors"
                      >
                        Essential Only
                      </button>
                      <button
                        onClick={() => setShowSettings(true)}
                        className="px-6 py-2.5 bg-white hover:bg-gray-50 text-gray-700 border-2 border-gray-300 rounded-lg font-semibold transition-colors flex items-center gap-2"
                      >
                        <Settings className="w-4 h-4" />
                        Customize
                      </button>
                    </div>
                  </div>

                  <button
                    onClick={() => setShowBanner(false)}
                    className="flex-shrink-0 p-1 hover:bg-gray-100 rounded transition-colors"
                    aria-label="Close banner"
                  >
                    <X className="w-5 h-5 text-gray-500" />
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center justify-between mb-6">
                  <div className="flex items-center gap-3">
                    <Settings className="w-6 h-6 text-blue-600" />
                    <h3 className="text-xl font-bold text-gray-900">
                      Cookie Preferences
                    </h3>
                  </div>
                  <button
                    onClick={() => setShowSettings(false)}
                    className="p-1 hover:bg-gray-100 rounded transition-colors"
                  >
                    <X className="w-5 h-5 text-gray-500" />
                  </button>
                </div>

                <div className="space-y-4 mb-6">
                  <div className="bg-gray-50 rounded-lg p-4 border border-gray-200">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <h4 className="font-semibold text-gray-900 mb-1">
                          Essential Cookies (Required)
                        </h4>
                        <p className="text-sm text-gray-600">
                          These cookies are necessary for the website to function properly. They enable core functionality
                          such as security, authentication, and session management.
                        </p>
                      </div>
                      <div className="ml-4 flex-shrink-0">
                        <div className="w-12 h-6 bg-blue-600 rounded-full flex items-center justify-end px-1">
                          <div className="w-4 h-4 bg-white rounded-full" />
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="bg-gray-50 rounded-lg p-4 border border-gray-200">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <h4 className="font-semibold text-gray-900 mb-1">
                          Functional Cookies
                        </h4>
                        <p className="text-sm text-gray-600">
                          These cookies enable personalized features and remember your preferences such as language,
                          region, and display settings.
                        </p>
                      </div>
                      <div className="ml-4 flex-shrink-0">
                        <button
                          onClick={() => togglePreference('functional')}
                          className={`w-12 h-6 rounded-full transition-colors flex items-center ${
                            preferences.functional ? 'bg-blue-600 justify-end' : 'bg-gray-300 justify-start'
                          } px-1`}
                        >
                          <div className="w-4 h-4 bg-white rounded-full" />
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="bg-gray-50 rounded-lg p-4 border border-gray-200">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <h4 className="font-semibold text-gray-900 mb-1">
                          Analytics Cookies
                        </h4>
                        <p className="text-sm text-gray-600">
                          These cookies help us understand how visitors interact with our website by collecting and
                          reporting information anonymously.
                        </p>
                      </div>
                      <div className="ml-4 flex-shrink-0">
                        <button
                          onClick={() => togglePreference('analytics')}
                          className={`w-12 h-6 rounded-full transition-colors flex items-center ${
                            preferences.analytics ? 'bg-blue-600 justify-end' : 'bg-gray-300 justify-start'
                          } px-1`}
                        >
                          <div className="w-4 h-4 bg-white rounded-full" />
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="bg-gray-50 rounded-lg p-4 border border-gray-200">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <h4 className="font-semibold text-gray-900 mb-1">
                          Performance Cookies
                        </h4>
                        <p className="text-sm text-gray-600">
                          These cookies help us monitor and improve the performance and speed of our website,
                          ensuring you have the best possible experience.
                        </p>
                      </div>
                      <div className="ml-4 flex-shrink-0">
                        <button
                          onClick={() => togglePreference('performance')}
                          className={`w-12 h-6 rounded-full transition-colors flex items-center ${
                            preferences.performance ? 'bg-blue-600 justify-end' : 'bg-gray-300 justify-start'
                          } px-1`}
                        >
                          <div className="w-4 h-4 bg-white rounded-full" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex gap-3">
                  <button
                    onClick={saveCustomPreferences}
                    className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold transition-colors"
                  >
                    Save Preferences
                  </button>
                  <button
                    onClick={acceptAll}
                    className="px-6 py-2.5 bg-gray-200 hover:bg-gray-300 text-gray-900 rounded-lg font-semibold transition-colors"
                  >
                    Accept All
                  </button>
                  <button
                    onClick={() => setShowSettings(false)}
                    className="px-6 py-2.5 bg-white hover:bg-gray-50 text-gray-700 border-2 border-gray-300 rounded-lg font-semibold transition-colors"
                  >
                    Cancel
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
