import { useState, useRef, useEffect } from 'react';
import { User, LogOut, CreditCard, Building2, Crown, ChevronDown, Shield, Lightbulb } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useOrganization } from '../contexts/OrganizationContext';
import { useSubscription } from '../contexts/SubscriptionContext';
import { useHelpTips } from '../contexts/HelpTipsContext';

interface UserProfileMenuProps {
  onNavigateToSubscription?: () => void;
}

export default function UserProfileMenu({ onNavigateToSubscription }: UserProfileMenuProps) {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const { organization, membership } = useOrganization();
  const { subscription } = useSubscription();
  const { isEnabled, toggleHelpTips } = useHelpTips();
  const [isOpen, setIsOpen] = useState(false);
  const [togglingHelp, setTogglingHelp] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const isSuperAdmin = user?.email === 'neilsen4tools@hotmail.co.uk';

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [isOpen]);

  if (!user) return null;

  const isLifetime = subscription?.plan?.slug === 'lifetime';
  const roleDisplay = membership?.role ? membership.role.charAt(0).toUpperCase() + membership.role.slice(1) : 'Member';

  return (
    <div className="relative" ref={menuRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 sm:gap-3 px-2 sm:px-4 py-2 rounded-lg hover:bg-gray-100 transition-colors min-h-[44px]"
      >
        <div className="w-8 h-8 sm:w-10 sm:h-10 bg-blue-500 rounded-full flex items-center justify-center text-white font-semibold text-sm sm:text-base">
          {user.email?.charAt(0).toUpperCase()}
        </div>
        <div className="text-left hidden sm:block">
          <div className="text-sm font-semibold text-gray-900 flex items-center gap-2">
            {user.email}
            {isLifetime && (
              <Crown className="w-4 h-4 text-yellow-500" title="Lifetime Access" />
            )}
          </div>
          {organization && (
            <div className="text-xs text-gray-500">{organization.name}</div>
          )}
        </div>
        <ChevronDown className={`w-4 h-4 text-gray-600 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-72 max-w-[calc(100vw-2rem)] bg-white rounded-lg shadow-xl border border-gray-200 z-50">
          <div className="p-4 border-b border-gray-200">
            <div className="flex items-start gap-3">
              <div className="w-12 h-12 bg-blue-500 rounded-full flex items-center justify-center text-white font-semibold text-lg">
                {user.email?.charAt(0).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-sm font-semibold text-gray-900 truncate flex items-center gap-2">
                  {user.email}
                  {isLifetime && (
                    <Crown className="w-4 h-4 text-yellow-500 flex-shrink-0" title="Lifetime Access" />
                  )}
                </div>
                <div className="text-xs text-gray-500 mt-1">{roleDisplay}</div>
                {organization && (
                  <div className="flex items-center gap-1 mt-1 text-xs text-gray-600">
                    <Building2 className="w-3 h-3" />
                    <span className="truncate">{organization.name}</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="p-3 border-b border-gray-200 bg-gradient-to-r from-blue-50 to-sky-50">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Lightbulb className="w-4 h-4 text-blue-600" />
                <span className="text-sm font-medium text-gray-900">Help Tips</span>
              </div>
              <button
                onClick={async (e) => {
                  e.stopPropagation();
                  setTogglingHelp(true);
                  await toggleHelpTips(!isEnabled);
                  setTogglingHelp(false);
                }}
                disabled={togglingHelp}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-all duration-300 ${
                  isEnabled ? 'bg-blue-600' : 'bg-gray-300'
                } ${togglingHelp ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
                aria-label="Toggle help tips"
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform duration-300 shadow-md ${
                    isEnabled ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
            <p className="text-xs text-gray-600">
              {isEnabled
                ? 'Tips appear after 60 seconds of inactivity'
                : 'Enable to see helpful guidance tips'}
            </p>
          </div>

          {subscription && (
            <div className="p-3 border-b border-gray-200 bg-gray-50">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs text-gray-600 mb-1">Current Plan</div>
                  <div className="text-sm font-semibold text-gray-900 flex items-center gap-2">
                    {subscription.plan.name}
                    {isLifetime && (
                      <span className="px-2 py-0.5 bg-yellow-100 text-yellow-800 text-xs rounded-full">
                        Lifetime
                      </span>
                    )}
                  </div>
                </div>
                {!isLifetime && subscription.isActive && (
                  <div className="text-xs text-gray-600">
                    {subscription.daysUntilRenewal} days left
                  </div>
                )}
              </div>
            </div>
          )}

          <div className="p-2">
            {isSuperAdmin && (
              <button
                onClick={() => {
                  setIsOpen(false);
                  navigate('/admin/login');
                }}
                className="w-full flex items-center gap-3 px-3 py-2 text-sm text-blue-600 hover:bg-blue-50 rounded-lg transition-colors font-medium"
              >
                <Shield className="w-4 h-4" />
                <span>Admin Dashboard</span>
              </button>
            )}

            {onNavigateToSubscription && (
              <button
                onClick={() => {
                  setIsOpen(false);
                  onNavigateToSubscription();
                }}
                className="w-full flex items-center gap-3 px-3 py-2 text-sm text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <CreditCard className="w-4 h-4" />
                <span>Subscription</span>
              </button>
            )}

            <button
              onClick={async () => {
                setIsOpen(false);
                await signOut();
                navigate('/', { replace: true });
              }}
              className="w-full flex items-center gap-3 px-3 py-2 text-sm text-red-600 hover:bg-red-50 rounded-lg transition-colors"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
