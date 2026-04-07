import { useState, useEffect, lazy, Suspense } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from './contexts/AuthContext';
import { useOrganization } from './contexts/OrganizationContext';
import { supabase } from './lib/supabase';
import { LIFETIME_EMAILS } from './config/constants';

const UploadOrders = lazy(() => import('./components/UploadOrders'));
const EnhancedDashboard = lazy(() => import('./components/EnhancedDashboard'));
const ScanToTray = lazy(() => import('./components/ScanToTray'));
const ScanToBox = lazy(() => import('./components/ScanToBox'));
const WarehouseLocations = lazy(() => import('./components/WarehouseLocations'));
const ItemManagement = lazy(() => import('./components/ItemManagement'));
const BoxManagement = lazy(() => import('./components/BoxManagement'));
const ReportsAnalytics = lazy(() => import('./components/ReportsAnalytics'));
const MobileScanToBox = lazy(() => import('./components/MobileScanToBox'));
const MobileItemList = lazy(() => import('./components/MobileItemList'));
const MobileBoxManagement = lazy(() => import('./components/MobileBoxManagement'));
const MobileDashboard = lazy(() => import('./components/MobileDashboard'));
const BroadcastBanner = lazy(() => import('./components/BroadcastBanner'));
const BroadcastManager = lazy(() => import('./components/BroadcastManager'));
const CustomerChatbot = lazy(() => import('./components/CustomerChatbot'));
const WhatnotPostage = lazy(() => import('./components/WhatnotPostage'));
const BarcodeNumbers = lazy(() => import('./components/BarcodeNumbers'));
const WhatnotProductLister = lazy(() => import('./components/WhatnotProductLister'));
const MobileProductPhoto = lazy(() => import('./components/MobileProductPhoto'));
const Login = lazy(() => import('./pages/Login'));
const Signup = lazy(() => import('./pages/Signup'));
const LandingPage = lazy(() => import('./pages/LandingPage'));
const Blog = lazy(() => import('./pages/Blog'));
const SubscriptionPage = lazy(() => import('./pages/SubscriptionPage'));
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'));
const ResetPassword = lazy(() => import('./pages/ResetPassword'));
const UserProfileMenu = lazy(() => import('./components/UserProfileMenu'));
const CompletePayment = lazy(() => import('./pages/CompletePayment'));
const SubscriptionPolling = lazy(() => import('./components/SubscriptionPolling'));
const DiagnosticTool = lazy(() => import('./pages/DiagnosticTool'));

type View = 'upload' | 'dashboard' | 'scan-tray' | 'scan-box' | 'warehouse' | 'items' | 'boxes' | 'reports' | 'broadcast' | 'postage' | 'barcodes' | 'product-lister' | 'subscription' | 'mobile' | 'mobile-box' | 'mobile-items' | 'mobile-boxes' | 'mobile-product-photo';

function App() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const { organization, loading: orgLoading } = useOrganization();
  const [subscription, setSubscription] = useState<any>(null);
  const [subscriptionLoading, setSubscriptionLoading] = useState(true);
  const [currentView, setCurrentView] = useState<View>(() => {
    const hash = window.location.hash;
    const path = window.location.pathname;
    const params = new URLSearchParams(window.location.search);
    const viewParam = params.get('view');

    console.log('[App] Initial view detection - path:', path, 'hash:', hash, 'viewParam:', viewParam);

    if (hash.includes('mobile-product-photo')) return 'mobile-product-photo';
    if (path === '/mobile' || path === '/mobile/') return 'mobile';
    if (path === '/mobile-box' || path === '/mobile-box/') return 'mobile-box';
    if (path === '/mobile-items' || path === '/mobile-items/') return 'mobile-items';
    if (path === '/mobile-boxes' || path === '/mobile-boxes/') return 'mobile-boxes';

    if (viewParam) {
      return viewParam as View;
    }

    return 'dashboard';
  });
  const [hasOrders, setHasOrders] = useState(false);

  const checkForExistingOrders = async () => {
    if (!organization?.id) {
      setHasOrders(false);
      return;
    }

    console.log('[App] Checking for existing orders for org:', organization.id, organization.name);

    const { data, error } = await supabase
      .from('orders')
      .select('id')
      .eq('org_id', organization.id)
      .limit(1);

    if (error) {
      console.error('[App] Error checking orders:', error);
      setHasOrders(false);
      return;
    }

    const hasData = data && data.length > 0;
    console.log('[App] Has orders:', hasData, 'Count:', data?.length || 0);
    setHasOrders(hasData);
  };

  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash;
      if (hash.includes('mobile-product-photo')) {
        setCurrentView('mobile-product-photo');
      }
    };

    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  useEffect(() => {
    if (organization?.id && currentView !== 'mobile-product-photo') {
      checkForExistingOrders();
      checkSubscriptionStatus();
    } else if (!organization?.id) {
      // Reset hasOrders when organization is not loaded
      setHasOrders(false);
      setSubscription(null);
      setSubscriptionLoading(false);
    }
  }, [organization?.id, currentView]);

  const checkSubscriptionStatus = async () => {
    if (!organization?.id) {
      setSubscriptionLoading(false);
      return;
    }

    console.log('[App] Checking subscription status for org:', organization.id);

    try {
      const { data, error } = await supabase
        .from('organization_subscriptions')
        .select('*')
        .eq('org_id', organization.id)
        .maybeSingle();

      if (error) {
        console.error('[App] Error checking subscription:', error);
        setSubscription(null);
      } else {
        console.log('[App] Subscription status:', data?.status);
        setSubscription(data);
      }
    } catch (error) {
      console.error('[App] Exception checking subscription:', error);
      setSubscription(null);
    } finally {
      setSubscriptionLoading(false);
    }
  };

  const handleUploadComplete = () => {
    setHasOrders(true);
    setCurrentView('dashboard');
  };

  const handleStartScanning = () => {
    setCurrentView('scan-tray');
  };

  const handleStartPacking = () => {
    console.log('[App] Navigation: start packing (scan-box)');
    setCurrentView('scan-box');
  };

  const handleBackToDashboard = () => {
    console.log('[App] Navigation: back to dashboard');
    setCurrentView('dashboard');
  };

  const handleUploadNew = () => {
    setCurrentView('upload');
  };

  const handleScanToTrayComplete = () => {
    setCurrentView('scan-box');
  };


  const handleShowWarehouse = () => {
    setCurrentView('warehouse');
  };

  const handleShowItemManagement = () => {
    setCurrentView('items');
  };

  const handleShowBoxManagement = () => {
    setCurrentView('boxes');
  };

  const handleShowReports = () => {
    setCurrentView('reports');
  };

  const handleShowBroadcast = () => {
    setCurrentView('broadcast');
  };

  const handleShowPostage = () => {
    setCurrentView('postage');
  };

  const handleShowBarcodes = () => {
    setCurrentView('barcodes');
  };

  const handleShowProductLister = () => {
    setCurrentView('product-lister');
  };

  const handleShowSubscription = () => {
    setCurrentView('subscription');
  };

  const LoadingFallback = () => (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-slate-100 flex items-center justify-center">
      <div className="text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
        <div className="text-lg text-gray-600">Loading...</div>
      </div>
    </div>
  );

  if (location.pathname === '/') {
    if (user && organization) {
      navigate('/dashboard');
      return null;
    }
    return (
      <Suspense fallback={<LoadingFallback />}>
        <LandingPage />
      </Suspense>
    );
  }

  if (location.pathname === '/login') {
    return (
      <Suspense fallback={<LoadingFallback />}>
        <Login />
      </Suspense>
    );
  }

  if (location.pathname === '/signup') {
    return (
      <Suspense fallback={<LoadingFallback />}>
        <Signup />
      </Suspense>
    );
  }

  if (location.pathname === '/blog') {
    return (
      <Suspense fallback={<LoadingFallback />}>
        <Blog />
      </Suspense>
    );
  }

  if (location.pathname === '/forgot-password') {
    return (
      <Suspense fallback={<LoadingFallback />}>
        <ForgotPassword />
      </Suspense>
    );
  }

  if (location.pathname === '/reset-password') {
    return (
      <Suspense fallback={<LoadingFallback />}>
        <ResetPassword />
      </Suspense>
    );
  }

  if (location.pathname === '/diagnostics') {
    return (
      <Suspense fallback={<LoadingFallback />}>
        <DiagnosticTool />
      </Suspense>
    );
  }

  if (authLoading || orgLoading || subscriptionLoading) {
    console.log('[App] Loading state - auth:', authLoading, 'org:', orgLoading, 'subscription:', subscriptionLoading);
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-slate-100 flex items-center justify-center">
        <div className="text-center">
          <div className="text-xl text-gray-600">Loading...</div>
        </div>
      </div>
    );
  }

  if (!user) {
    console.log('[App] No user found, redirecting to landing page');
    navigate('/');
    return null;
  }

  if (!organization) {
    console.log('[App] No organization found for user:', user.id);
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-slate-100 flex items-center justify-center p-4">
        <div className="bg-white rounded-lg shadow-xl p-8 max-w-md text-center">
          <h2 className="text-2xl font-bold text-gray-900 mb-4">No Organization Found</h2>
          <p className="text-gray-600 mb-6">
            You are not a member of any organization. Please contact support or create an organization.
          </p>
          <button
            onClick={async () => {
              console.log('[App] User signing out due to no organization');
              await supabase.auth.signOut();
              navigate('/login');
            }}
            className="bg-blue-500 text-white px-6 py-2 rounded-lg hover:bg-blue-600"
          >
            Back to Login
          </button>
        </div>
      </div>
    );
  }

  // Check if user just returned from Stripe checkout
  const searchParams = new URLSearchParams(location.search);
  const checkoutSuccess = searchParams.get('checkout') === 'success';

  // Check if user has valid subscription (unless they're on special lifetime accounts)
  const isSpecialAccount = user.email && LIFETIME_EMAILS.includes(user.email);
  const hasValidSubscription = subscription && ['active', 'trialing'].includes(subscription.status);
  const needsPaymentSetup = subscription && subscription.status === 'pending_payment';

  // If user has active or trialing subscription but is on payment page, redirect to dashboard
  if (hasValidSubscription && location.pathname === '/complete-payment') {
    console.log('[App] User has valid subscription, redirecting from payment page to dashboard');
    navigate('/dashboard');
    return null;
  }

  // Render complete payment page for users who need it
  if (location.pathname === '/complete-payment') {
    return (
      <Suspense fallback={<LoadingFallback />}>
        <CompletePayment />
      </Suspense>
    );
  }

  // If user just returned from Stripe checkout success, show polling screen
  if (checkoutSuccess && !hasValidSubscription && !isSpecialAccount) {
    console.log('[App] Checkout success detected, polling for subscription...');
    return (
      <Suspense fallback={<LoadingFallback />}>
        <SubscriptionPolling
          onSubscriptionActive={() => {
            // Refresh subscription status and redirect to dashboard
            checkSubscriptionStatus().then(() => {
              navigate('/dashboard', { replace: true });
              window.location.reload(); // Force reload to ensure all contexts are updated
            });
          }}
        />
      </Suspense>
    );
  }

  // Check if user is in the middle of signup checkout process
  // This flag is set by SignupForm before calling Stripe and cleared by SubscriptionPolling after success
  const getSignupCheckoutState = () => {
    try {
      const stateStr = sessionStorage.getItem('signup_checkout_pending');
      if (!stateStr) return null;

      // Handle legacy boolean format
      if (stateStr === 'true') return { pending: true, timestamp: Date.now() };

      // Parse JSON format
      const state = JSON.parse(stateStr);

      // Check if state is stale (older than 5 minutes)
      const age = Date.now() - state.timestamp;
      const FIVE_MINUTES = 5 * 60 * 1000;

      if (age > FIVE_MINUTES) {
        console.log('[App] Signup checkout state is stale (older than 5 minutes), clearing');
        sessionStorage.removeItem('signup_checkout_pending');
        sessionStorage.removeItem('stripe_checkout_url');
        sessionStorage.removeItem('stripe_redirect_attempted');
        return null;
      }

      return state;
    } catch (e) {
      console.error('[App] Error parsing signup checkout state:', e);
      sessionStorage.removeItem('signup_checkout_pending');
      return null;
    }
  };

  const signupCheckoutState = getSignupCheckoutState();
  const signupCheckoutPending = signupCheckoutState?.pending === true;

  // CRITICAL: If signup checkout is pending, DO NOT redirect anywhere
  // User is in the process of being redirected to Stripe from signup page
  if (signupCheckoutPending) {
    console.log('[App] Signup checkout pending - preventing all redirects', {
      pathname: location.pathname,
      checkoutAge: signupCheckoutState ? Date.now() - signupCheckoutState.timestamp : 0
    });

    // If we're on signup page, let SignupForm handle the redirect
    if (location.pathname === '/signup') {
      console.log('[App] On signup page with pending checkout - SignupForm will handle redirect');
      return null;
    }

    // If we're NOT on signup page but checkout is pending, this is unusual
    // Check if user might have manually navigated or been redirected elsewhere
    const redirectAttempted = sessionStorage.getItem('stripe_redirect_attempted');
    if (redirectAttempted) {
      const timeSinceRedirect = Date.now() - parseInt(redirectAttempted);
      // If more than 10 seconds have passed since redirect attempt, something failed
      if (timeSinceRedirect > 10000) {
        console.warn('[App] Signup checkout pending but redirect was >10s ago and not on signup page');
        console.warn('[App] User may have navigated away or redirect failed - allowing normal flow');
        // Clear the flags and let normal redirect logic handle it
        sessionStorage.removeItem('signup_checkout_pending');
        sessionStorage.removeItem('stripe_redirect_attempted');
      } else {
        // Redirect is recent, redirect back to signup where they should be
        console.log('[App] Redirecting back to signup page where checkout is pending');
        navigate('/signup');
        return null;
      }
    } else {
      // No redirect attempted yet but checkout pending - redirect to signup
      console.log('[App] Checkout pending without redirect attempt - redirecting to signup');
      navigate('/signup');
      return null;
    }
  }

  // Redirect to complete payment if pending payment setup (except special accounts)
  // Don't redirect if:
  // - subscription is still loading
  // - user just came back from checkout
  // - user is on signup page
  // - user is viewing subscription management page
  // - signup checkout is pending (already handled above)
  if (!isSpecialAccount &&
      !subscriptionLoading &&
      !checkoutSuccess &&
      (needsPaymentSetup || !subscription) &&
      location.pathname !== '/complete-payment' &&
      location.pathname !== '/signup' &&
      currentView !== 'subscription') {
    console.log('[App] Payment setup required, redirecting to complete payment. Status:', subscription?.status || 'no subscription');
    navigate('/complete-payment');
    return null;
  }

  if (currentView === 'upload') {
    return (
      <Suspense fallback={<LoadingFallback />}>
        <BroadcastBanner />
        <UploadOrders onUploadComplete={handleUploadComplete} onBack={handleBackToDashboard} />
        <CustomerChatbot variant="authenticated" />
      </Suspense>
    );
  }

  if (currentView === 'subscription') {
    return (
      <Suspense fallback={<LoadingFallback />}>
        <SubscriptionPage onBack={handleBackToDashboard} />
      </Suspense>
    );
  }

  if (currentView === 'dashboard') {
    return (
      <Suspense fallback={<LoadingFallback />}>
        <div className="fixed top-4 right-4 z-50">
          <UserProfileMenu onNavigateToSubscription={handleShowSubscription} />
        </div>
        <BroadcastBanner />
        <EnhancedDashboard
          onStartScanning={handleStartScanning}
          onStartPacking={handleStartPacking}
          onUploadNew={handleUploadNew}
          onShowWarehouse={handleShowWarehouse}
          onShowItemManagement={handleShowItemManagement}
          onShowBoxManagement={handleShowBoxManagement}
          onShowReports={handleShowReports}
          onShowBroadcast={handleShowBroadcast}
          onShowPostage={handleShowPostage}
          onShowBarcodes={handleShowBarcodes}
          onShowProductLister={handleShowProductLister}
        />
        <CustomerChatbot variant="authenticated" />
      </Suspense>
    );
  }

  if (currentView === 'scan-tray') {
    return (
      <Suspense fallback={<LoadingFallback />}>
        <BroadcastBanner />
        <ScanToTray onComplete={handleScanToTrayComplete} onBack={handleBackToDashboard} />
        <CustomerChatbot variant="authenticated" />
      </Suspense>
    );
  }

  if (currentView === 'scan-box') {
    return (
      <Suspense fallback={<LoadingFallback />}>
        <BroadcastBanner />
        <ScanToBox onBack={handleBackToDashboard} />
        <CustomerChatbot variant="authenticated" />
      </Suspense>
    );
  }

  if (currentView === 'warehouse') {
    return (
      <Suspense fallback={<LoadingFallback />}>
        <BroadcastBanner />
        <WarehouseLocations onBack={handleBackToDashboard} />
        <CustomerChatbot variant="authenticated" />
      </Suspense>
    );
  }

  if (currentView === 'items') {
    return (
      <Suspense fallback={<LoadingFallback />}>
        <BroadcastBanner />
        <ItemManagement onBack={handleBackToDashboard} />
        <CustomerChatbot variant="authenticated" />
      </Suspense>
    );
  }

  if (currentView === 'boxes') {
    return (
      <Suspense fallback={<LoadingFallback />}>
        <BroadcastBanner />
        <BoxManagement onBack={handleBackToDashboard} />
        <CustomerChatbot variant="authenticated" />
      </Suspense>
    );
  }

  if (currentView === 'reports') {
    return (
      <Suspense fallback={<LoadingFallback />}>
        <BroadcastBanner />
        <ReportsAnalytics onBack={handleBackToDashboard} />
        <CustomerChatbot variant="authenticated" />
      </Suspense>
    );
  }

  if (currentView === 'broadcast') {
    return (
      <Suspense fallback={<LoadingFallback />}>
        <BroadcastBanner />
        <BroadcastManager onBack={handleBackToDashboard} />
        <CustomerChatbot variant="authenticated" />
      </Suspense>
    );
  }

  if (currentView === 'postage') {
    return (
      <Suspense fallback={<LoadingFallback />}>
        <BroadcastBanner />
        <WhatnotPostage onBack={handleBackToDashboard} />
        <CustomerChatbot variant="authenticated" />
      </Suspense>
    );
  }

  if (currentView === 'barcodes') {
    return (
      <Suspense fallback={<LoadingFallback />}>
        <BroadcastBanner />
        <BarcodeNumbers onBack={handleBackToDashboard} />
        <CustomerChatbot variant="authenticated" />
      </Suspense>
    );
  }

  if (currentView === 'product-lister') {
    return (
      <Suspense fallback={<LoadingFallback />}>
        <BroadcastBanner />
        <WhatnotProductLister onBack={handleBackToDashboard} />
        <CustomerChatbot variant="authenticated" />
      </Suspense>
    );
  }

  if (currentView === 'mobile') {
    return (
      <Suspense fallback={<LoadingFallback />}>
        <MobileDashboard />
      </Suspense>
    );
  }

  if (currentView === 'mobile-box') {
    return (
      <Suspense fallback={<LoadingFallback />}>
        <MobileScanToBox />
      </Suspense>
    );
  }

  if (currentView === 'mobile-items') {
    return (
      <Suspense fallback={<LoadingFallback />}>
        <div className="min-h-screen bg-slate-900">
          <MobileItemList />
        </div>
      </Suspense>
    );
  }

  if (currentView === 'mobile-boxes') {
    return (
      <Suspense fallback={<LoadingFallback />}>
        <div className="min-h-screen bg-slate-900">
          <MobileBoxManagement />
        </div>
      </Suspense>
    );
  }

  if (currentView === 'mobile-product-photo') {
    return (
      <Suspense fallback={<LoadingFallback />}>
        <MobileProductPhoto />
      </Suspense>
    );
  }

  if (!hasOrders) {
    return (
      <Suspense fallback={<LoadingFallback />}>
        <BroadcastBanner />
        <UploadOrders onUploadComplete={handleUploadComplete} />
        <CustomerChatbot variant="authenticated" />
      </Suspense>
    );
  }

  return null;
}

export default App;
