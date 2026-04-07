import { useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import { UserPlus, Mail, Lock, AlertCircle, CheckCircle, CreditCard, CheckSquare, Loader2 } from 'lucide-react';
import { LIFETIME_EMAILS, TRIAL_DAYS, ORG_CREATION_CONFIG, EMAIL_REGEX, PASSWORD_MIN_LENGTH } from '../../config/constants';

interface SignupFormProps {
  selectedPlan?: string;
  onSuccess?: () => void;
  onSwitchToLogin?: () => void;
  onCheckoutStart?: () => void;
}

export default function SignupForm({ selectedPlan = 'pro', onSuccess, onSwitchToLogin, onCheckoutStart }: SignupFormProps) {
  const { signUp } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState('Creating account...');
  const [checkoutUrl, setCheckoutUrl] = useState<string | null>(null);
  const [showManualRedirect, setShowManualRedirect] = useState(false);

  const isPaidPlan = true;

  const validateEmail = (email: string): boolean => {
    if (!EMAIL_REGEX.test(email)) {
      setEmailError('Please enter a valid email address');
      return false;
    }
    setEmailError(null);
    return true;
  };

  const handleEmailBlur = () => {
    if (email) {
      validateEmail(email);
    }
  };

  const getErrorMessage = (error: any): string => {
    const message = error.message || error.toString();

    // Map common Supabase errors to friendly messages
    if (message.includes('User already registered')) {
      return 'An account with this email already exists. Please sign in instead.';
    }
    if (message.includes('Invalid email')) {
      return 'Please enter a valid email address.';
    }
    if (message.includes('Password should be at least')) {
      return `Password must be at least ${PASSWORD_MIN_LENGTH} characters long.`;
    }
    if (message.includes('Unable to validate email')) {
      return 'Unable to validate email address. Please check your connection and try again.';
    }

    return message;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setEmailError(null);

    // Validate email format
    if (!validateEmail(email)) {
      return;
    }

    // Validate passwords
    if (password !== confirmPassword) {
      setError('Passwords do not match. Please re-enter your password.');
      return;
    }

    if (password.length < PASSWORD_MIN_LENGTH) {
      setError(`Password must be at least ${PASSWORD_MIN_LENGTH} characters long.`);
      return;
    }

    // Check terms acceptance
    if (!acceptedTerms) {
      setError('You must accept the Terms of Service and Privacy Policy to continue.');
      return;
    }

    setLoading(true);
    setLoadingMessage('Creating your account...');

    // Create user account
    const { error: signUpError, data } = await signUp(email, password);

    console.log('Signup response:', { error: signUpError, data });

    if (signUpError) {
      console.error('Signup error:', signUpError);
      setError(getErrorMessage(signUpError));
      setLoading(false);
      return;
    }

    // Check if data exists
    if (!data) {
      console.error('No data returned from signup');
      setError('Signup failed. Please try again or contact support.');
      setLoading(false);
      return;
    }

    console.log('Signup data:', { user: data.user, session: data.session });

    // Check if user needs to confirm email (shouldn't happen if disabled)
    if (data.user && !data.session) {
      console.warn('Email confirmation required - session not created');
      setError('Email confirmation is required. Please check your email and click the confirmation link, then try signing in.');
      setLoading(false);
      return;
    }

    setLoadingMessage('Setting up your account...');

    // Sign in immediately after signup to get a session
    const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    console.log('Sign in response:', { error: signInError, data: signInData });

    if (signInError) {
      console.error('Sign in error after signup:', signInError);
      setError('Account created! Please go to the sign in page to continue.');
      setSuccess(true);
      setLoading(false);
      return;
    }

    if (!signInData.session) {
      console.error('No session after sign in');
      setError('Account created! Please go to the sign in page to continue.');
      setSuccess(true);
      setLoading(false);
      return;
    }

    console.log('Session created successfully for user:', signInData.session.user.id);

    const session = signInData.session;
    const isLifetimeUser = LIFETIME_EMAILS.includes(email.toLowerCase());

    // Check if lifetime user - skip Stripe and go directly to dashboard
    if (isLifetimeUser) {
      console.log('Lifetime user detected, skipping Stripe checkout');
      setLoadingMessage('Activating your lifetime account...');

      // Wait briefly for organization creation
      await new Promise(resolve => setTimeout(resolve, 2000));

      if (onSuccess) {
        onSuccess();
      }
      return;
    }

    // Regular users: redirect to Stripe checkout
    try {
      setLoadingMessage('Creating your organization...');

      // Wait for organization to be created by trigger (with increased timeout)
      let membership = null;
      let retries = 0;
      const maxRetries = ORG_CREATION_CONFIG.MAX_RETRIES;

      console.log(`Checking for organization membership (max retries: ${maxRetries})...`);

      while (!membership && retries < maxRetries) {
        await new Promise(resolve => setTimeout(resolve, ORG_CREATION_CONFIG.RETRY_DELAY_MS));

        console.log(`Organization check attempt ${retries + 1}/${maxRetries} for user ${session.user.id}`);

        const { data, error: membershipError } = await supabase
          .from('organization_members')
          .select('org_id')
          .eq('user_id', session.user.id)
          .maybeSingle();

        if (membershipError) {
          console.error('Membership query error:', membershipError);

          // Check if this is an RLS policy error
          if (membershipError.message?.includes('policy') || membershipError.message?.includes('RLS')) {
            console.error('RLS policy error detected - this may indicate a database configuration issue');
            setError(
              'Account created but unable to access organization due to permissions. ' +
              'Please sign in and contact support if the issue persists. Error: ' + membershipError.message
            );
            setLoading(false);
            return;
          }
        }

        console.log('Membership query result:', { data, error: membershipError });

        if (data) {
          membership = data;
          console.log('Organization membership found:', membership);
          break;
        }

        retries++;
      }

      if (!membership) {
        console.error(`Organization not created after ${maxRetries} retries`);

        // Final check: Try to query organizations directly by owner_id as fallback
        console.log('Attempting fallback: query organizations by owner_id');
        const { data: orgByOwner, error: orgError } = await supabase
          .from('organizations')
          .select('id')
          .eq('owner_id', session.user.id)
          .maybeSingle();

        if (!orgError && orgByOwner) {
          console.log('Organization found via owner_id fallback:', orgByOwner.id);
          membership = { org_id: orgByOwner.id };
        } else {
          console.error('Fallback also failed:', orgError);
          setError(
            'Your organization is still being set up. This is taking longer than expected. ' +
            'Please wait a moment and try signing in. Your account has been created successfully. ' +
            'If you continue to have issues after 1 minute, please contact support.'
          );
          setLoading(false);
          return;
        }
      }

      // Check if organization already has a subscription
      const { data: existingSubscription, error: subCheckError } = await supabase
        .from('organization_subscriptions')
        .select('status, stripe_customer_id')
        .eq('org_id', membership.org_id)
        .maybeSingle();

      if (subCheckError) {
        console.error('Error checking subscription:', subCheckError);
      }

      // If subscription exists and is active/trialing, skip to dashboard
      if (existingSubscription && ['active', 'trialing'].includes(existingSubscription.status)) {
        console.log('Active subscription found, redirecting to dashboard');
        if (onSuccess) {
          onSuccess();
        }
        return;
      }

      // Set session storage flags with timestamp to prevent App.tsx from redirecting during checkout
      const signupState = {
        pending: true,
        timestamp: Date.now(),
        org_id: membership.org_id,
        attempt: 1
      };
      sessionStorage.setItem('signup_checkout_pending', JSON.stringify(signupState));
      console.log('[SignupForm] Set signup_checkout_pending flag to prevent premature redirects', signupState);

      // Notify parent that we're starting checkout process (prevents redirect)
      if (onCheckoutStart) {
        onCheckoutStart();
      }

      setLoadingMessage('Establishing secure session...');

      // CRITICAL FIX: Wait for session to propagate to Supabase client
      // This prevents "Unauthorized" errors when calling edge functions immediately after sign-in
      console.log('[SignupForm] Waiting for session to propagate to client...');
      await new Promise(resolve => setTimeout(resolve, 1500));

      setLoadingMessage('Verifying authentication...');

      // Verify session is valid before calling Stripe
      console.log('[SignupForm] Verifying session...');
      const { data: sessionCheck, error: sessionError } = await supabase.auth.getSession();

      if (sessionError || !sessionCheck.session) {
        console.error('[SignupForm] Session verification failed:', sessionError);
        console.error('[SignupForm] Session data:', sessionCheck);

        // Try refreshing the session
        console.log('[SignupForm] Attempting to refresh session...');
        const { data: refreshData, error: refreshError } = await supabase.auth.refreshSession();

        if (refreshError || !refreshData.session) {
          console.error('[SignupForm] Session refresh failed:', refreshError);
          setError(
            'Authentication session issue. Your account was created successfully. ' +
            'Please try signing in manually to complete payment setup.'
          );
          sessionStorage.removeItem('signup_checkout_pending');
          sessionStorage.removeItem('stripe_checkout_url');
          sessionStorage.removeItem('stripe_redirect_attempted');
          setLoading(false);
          return;
        }

        console.log('[SignupForm] Session refreshed successfully');
      } else {
        console.log('[SignupForm] Session verified successfully:', {
          user_id: sessionCheck.session.user.id,
          expires_at: sessionCheck.session.expires_at
        });
      }

      setLoadingMessage('Preparing payment setup...');

      // Call Stripe checkout edge function with retry logic
      let checkoutData = null;
      let checkoutError = null;
      const maxCheckoutRetries = 2;

      for (let attempt = 1; attempt <= maxCheckoutRetries; attempt++) {
        console.log(`[SignupForm] Calling stripe-checkout (attempt ${attempt}/${maxCheckoutRetries}) with org_id:`, membership.org_id);

        if (attempt > 1) {
          setLoadingMessage(`Retrying payment setup (attempt ${attempt})...`);
        }

        const result = await supabase.functions.invoke('stripe-checkout', {
          body: {
            org_id: membership.org_id,
            plan_slug: 'pro',
            trial_days: TRIAL_DAYS
          }
        });

        checkoutData = result.data;
        checkoutError = result.error;

        // Log the complete response for debugging
        console.log(`[SignupForm] Stripe checkout attempt ${attempt} response:`, {
          hasData: !!checkoutData,
          hasError: !!checkoutError,
          data: checkoutData,
          error: checkoutError,
          errorMessage: checkoutError?.message,
          errorContext: checkoutError?.context,
          errorStatus: checkoutError?.status
        });

        // If successful, break out of retry loop
        if (!checkoutError) {
          console.log('[SignupForm] Stripe checkout successful on attempt', attempt);
          break;
        }

        // If error is "Unauthorized" and we have retries left, try again after refreshing session
        const errorMsg = checkoutError.message || '';
        if ((errorMsg.includes('Unauthorized') || errorMsg.includes('401')) && attempt < maxCheckoutRetries) {
          console.warn(`[SignupForm] Attempt ${attempt} failed with Unauthorized, refreshing session and retrying...`);

          // Refresh session before retry
          const { error: refreshError } = await supabase.auth.refreshSession();
          if (refreshError) {
            console.error('[SignupForm] Session refresh failed:', refreshError);
            break; // Give up on retries if we can't refresh
          }

          // Wait a bit before retry
          await new Promise(resolve => setTimeout(resolve, 1000));
          continue;
        }

        // For other errors, don't retry
        console.error(`[SignupForm] Attempt ${attempt} failed with non-retryable error:`, checkoutError);
        break;
      }

      setLoadingMessage('Redirecting to payment...');

      // Check if we have an error OR if data is unexpectedly null/empty
      if (checkoutError || !checkoutData) {
        if (checkoutError) {
          console.error('[SignupForm] Checkout error after all retries:', checkoutError);
          console.error('[SignupForm] Checkout error details:', JSON.stringify(checkoutError, null, 2));
        }
        if (!checkoutData) {
          console.error('[SignupForm] No checkout data received (data is null/undefined)');
        }

        const errorMsg = checkoutError?.message || (!checkoutData ? 'No checkout data received' : 'Unknown error');

        console.error('[SignupForm] ===== STRIPE CHECKOUT FAILED =====');
        console.error('[SignupForm] Error Message:', errorMsg);
        console.error('[SignupForm] Full Error Object:', checkoutError);
        console.error('[SignupForm] Checkout Data:', checkoutData);
        console.error('[SignupForm] User will see this on screen now');
        console.error('[SignupForm] ===== END ERROR REPORT =====');

        // Provide helpful error messages with action steps
        if (errorMsg.includes('Unauthorized') || errorMsg.includes('401')) {
          setError(
            'Authentication session expired or invalid. Your account was created successfully. ' +
            'Please sign in manually to complete payment setup. If this persists, try clearing your browser cache.'
          );
        } else if (errorMsg.includes('STRIPE_SECRET_KEY')) {
          setError(
            'Payment system is not configured. Please contact support. ' +
            '(Admin: Set STRIPE_SECRET_KEY in Supabase Dashboard → Edge Functions → Manage secrets)'
          );
        } else if (errorMsg.includes('non-2xx') || errorMsg.includes('FunctionsRelayError') || errorMsg.includes('FunctionsHttpError')) {
          setError(
            'Unable to connect to payment system. Please try again in a few moments. ' +
            'If this problem persists, please contact support. Your account has been created.'
          );
        } else if (errorMsg.includes('Only organization owners')) {
          setError(
            'Permission error. Your account was created but there was an organization setup issue. ' +
            'Please try signing in. If this continues, contact support.'
          );
        } else if (errorMsg.includes('Organization not found')) {
          setError(
            'Organization setup is still in progress. Please wait a moment and try signing in. ' +
            'Your account has been created successfully.'
          );
        } else if (!checkoutData) {
          setError(
            'Payment system did not return checkout URL. Your account was created successfully. ' +
            'Please try signing in to complete payment setup. Technical details: ' + errorMsg
          );
        } else {
          setError(
            `Payment setup error: ${errorMsg}. Your account was created successfully. ` +
            'Please try signing in to complete payment setup. If this persists, contact support with this error message.'
          );
        }
        // Clear all signup flags on error so user can try again
        sessionStorage.removeItem('signup_checkout_pending');
        sessionStorage.removeItem('stripe_checkout_url');
        sessionStorage.removeItem('stripe_redirect_attempted');
        setLoading(false);
        return;
      }

      console.log('Checkout data received:', checkoutData);

      // Redirect to Stripe checkout
      if (checkoutData?.checkout_url) {
        console.log('[SignupForm] Redirecting to Stripe checkout:', checkoutData.checkout_url);

        // Store checkout URL for manual redirect if needed
        setCheckoutUrl(checkoutData.checkout_url);
        sessionStorage.setItem('stripe_checkout_url', checkoutData.checkout_url);
        sessionStorage.setItem('stripe_redirect_attempted', Date.now().toString());

        // Set a safety timeout to show manual redirect option if auto-redirect fails
        const redirectTimeout = setTimeout(() => {
          console.warn('[SignupForm] Redirect taking longer than expected - showing manual option');
          setShowManualRedirect(true);
          setLoadingMessage('Redirect delayed. Click below to continue manually.');
        }, 5000);

        // Set a longer timeout to clear flag if user never leaves page (30 seconds)
        const cleanupTimeout = setTimeout(() => {
          console.error('[SignupForm] Redirect timeout - clearing flag as safety measure');
          const currentState = sessionStorage.getItem('signup_checkout_pending');
          if (currentState) {
            try {
              const state = JSON.parse(currentState);
              // Only clear if timestamp is old (truly stuck)
              if (Date.now() - state.timestamp > 30000) {
                sessionStorage.removeItem('signup_checkout_pending');
              }
            } catch (e) {
              sessionStorage.removeItem('signup_checkout_pending');
            }
          }
        }, 30000);

        // Attempt redirect
        try {
          console.log('[SignupForm] Attempting redirect to:', checkoutData.checkout_url);
          // Flag will be cleared by SubscriptionPolling after successful payment
          window.location.href = checkoutData.checkout_url;

          // If we reach here, redirect was initiated (though we can't guarantee it succeeded)
          console.log('[SignupForm] Redirect initiated successfully');
        } catch (redirectError) {
          console.error('[SignupForm] Failed to redirect:', redirectError);
          clearTimeout(redirectTimeout);
          clearTimeout(cleanupTimeout);
          setShowManualRedirect(true);
          setLoadingMessage('Automatic redirect failed. Click the button below to continue.');
        }
      } else {
        console.error('No checkout URL in response:', checkoutData);

        // Check if there's an error in the response
        if (checkoutData?.error) {
          setError(`Payment system error: ${checkoutData.error}. Please contact support.`);
        } else {
          setError(
            'Unable to proceed to payment. The payment system may be temporarily unavailable. ' +
            'Please try again in a few moments or contact support.'
          );
        }
        // Clear all signup flags on error so user can try again
        sessionStorage.removeItem('signup_checkout_pending');
        sessionStorage.removeItem('stripe_checkout_url');
        sessionStorage.removeItem('stripe_redirect_attempted');
        setLoading(false);
      }
    } catch (err: any) {
      console.error('[SignupForm] Checkout error:', err);
      setError(
        `An unexpected error occurred: ${err.message || 'Unknown error'}. ` +
        'Please try again. If this continues, contact support.'
      );
      // Clear all signup flags on error so user can try again
      sessionStorage.removeItem('signup_checkout_pending');
      sessionStorage.removeItem('stripe_checkout_url');
      sessionStorage.removeItem('stripe_redirect_attempted');
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="w-full max-w-md">
        <div className="bg-white rounded-xl shadow-xl p-4 sm:p-6 md:p-8">
          <div className="flex items-center justify-center mb-6">
            <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center">
              <CheckCircle className="w-6 h-6 text-green-600" />
            </div>
          </div>

          <h2 className="text-2xl font-bold text-gray-900 text-center mb-2">
            Account Created!
          </h2>
          <p className="text-gray-600 text-center mb-6">
            Your account has been created successfully. You can now sign in.
          </p>

          {onSwitchToLogin && (
            <button
              onClick={onSwitchToLogin}
              className="w-full bg-blue-600 text-white py-3 rounded-lg hover:bg-blue-700 transition-colors font-semibold"
            >
              Go to Sign In
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <>
      {loading && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-2xl p-8 max-w-md w-full mx-4">
            <div className="flex flex-col items-center">
              <Loader2 className="w-12 h-12 text-blue-600 animate-spin mb-4" />
              <h3 className="text-xl font-bold text-gray-900 mb-2">Setting Up Your Account</h3>
              <p className="text-gray-600 text-center mb-4">{loadingMessage}</p>

              {showManualRedirect && checkoutUrl && (
                <div className="w-full mt-4">
                  <div className="p-3 bg-yellow-50 border border-yellow-200 rounded-lg mb-3">
                    <p className="text-sm text-yellow-800 text-center">
                      The automatic redirect is taking longer than expected.
                    </p>
                  </div>
                  <a
                    href={checkoutUrl}
                    className="block w-full bg-blue-600 text-white py-3 rounded-lg hover:bg-blue-700 transition-colors font-semibold text-center"
                  >
                    Continue to Payment Setup
                  </a>
                </div>
              )}

              <div className="mt-4 text-sm text-gray-500 text-center">
                Please wait, this may take a few moments...
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="w-full max-w-md">
        <div className="bg-white rounded-xl shadow-xl p-4 sm:p-6 md:p-8">
        <div className="flex items-center justify-center mb-6">
          <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center">
            <UserPlus className="w-6 h-6 text-blue-600" />
          </div>
        </div>

        <h2 className="text-2xl font-bold text-gray-900 text-center mb-2">
          Create Account
        </h2>
        <p className="text-gray-600 text-center mb-6">
          Start your {TRIAL_DAYS}-day free trial
        </p>
        <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-lg flex items-start gap-2">
          <CreditCard className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
          <p className="text-sm text-blue-800">
            You'll enter your card details to start your {TRIAL_DAYS}-day free trial. Your card will only be charged £39.99/month after the trial ends.
          </p>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg flex items-start gap-2">
            <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
            <p className="text-sm text-red-800">{error}</p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="email" className="block text-sm font-semibold text-gray-700 mb-2">
              Email Address
            </label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
              <input
                id="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                autoCapitalize="off"
                autoCorrect="off"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onBlur={handleEmailBlur}
                required
                className={`w-full pl-10 pr-4 py-3 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-base ${
                  emailError ? 'border-red-300 bg-red-50' : 'border-gray-300'
                }`}
                placeholder="you@example.com"
              />
            </div>
            {emailError && (
              <p className="mt-1 text-sm text-red-600">{emailError}</p>
            )}
          </div>

          <div>
            <label htmlFor="password" className="block text-sm font-semibold text-gray-700 mb-2">
              Password
            </label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
              <input
                id="password"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder="At least 6 characters"
              />
            </div>
          </div>

          <div>
            <label htmlFor="confirmPassword" className="block text-sm font-semibold text-gray-700 mb-2">
              Confirm Password
            </label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
              <input
                id="confirmPassword"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder="Re-enter your password"
              />
            </div>
          </div>

          <div className="flex items-start gap-3">
            <button
              type="button"
              onClick={() => setAcceptedTerms(!acceptedTerms)}
              className="mt-1 flex-shrink-0"
            >
              <div className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-colors ${
                acceptedTerms ? 'bg-blue-600 border-blue-600' : 'border-gray-300 bg-white'
              }`}>
                {acceptedTerms && <CheckSquare className="w-4 h-4 text-white" />}
              </div>
            </button>
            <label className="text-sm text-gray-600 cursor-pointer" onClick={() => setAcceptedTerms(!acceptedTerms)}>
              I accept the{' '}
              <a href="/terms" target="_blank" className="text-blue-600 hover:text-blue-700 font-semibold">
                Terms of Service
              </a>
              {' '}and{' '}
              <a href="/privacy" target="_blank" className="text-blue-600 hover:text-blue-700 font-semibold">
                Privacy Policy
              </a>
            </label>
          </div>

          <button
            type="submit"
            disabled={loading || !acceptedTerms}
            className="w-full bg-blue-600 text-white py-3 rounded-lg hover:bg-blue-700 transition-colors font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? loadingMessage : 'Continue to Payment'}
          </button>
        </form>

        {onSwitchToLogin && (
          <div className="mt-6 text-center">
            <p className="text-gray-600">
              Already have an account?{' '}
              <button
                onClick={onSwitchToLogin}
                className="text-blue-600 hover:text-blue-700 font-semibold"
              >
                Sign in
              </button>
            </p>
          </div>
        )}
      </div>
    </div>
    </>
  );
}
