import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import App from './App.tsx';
import ErrorBoundary from './components/ErrorBoundary';
import CookieConsent from './components/CookieConsent';
import TermsOfService from './pages/TermsOfService';
import PrivacyPolicy from './pages/PrivacyPolicy';
import RefundPolicy from './pages/RefundPolicy';
import AdminDashboard from './pages/AdminDashboard';
import AdminLogin from './pages/AdminLogin';
import AdminSettings from './pages/AdminSettings';
import UserSettings from './pages/UserSettings';
import TestStripeConfig from './pages/TestStripeConfig';
import { AuthProvider } from './contexts/AuthContext';
import { OrganizationProvider } from './contexts/OrganizationContext';
import { SubscriptionProvider } from './contexts/SubscriptionContext';
import { ProgressProvider } from './contexts/ProgressContext';
import { HelpTipsProvider } from './contexts/HelpTipsContext';
import { HoverHelpProvider } from './contexts/HoverHelpContext';
import { useOrganization } from './contexts/OrganizationContext';
import './index.css';

function SubscriptionProviderWrapper() {
  const { organization } = useOrganization();

  return (
    <SubscriptionProvider orgId={organization?.id}>
      <ProgressProvider>
        <Routes>
          <Route path="/terms" element={<TermsOfService />} />
          <Route path="/privacy" element={<PrivacyPolicy />} />
          <Route path="/refund-policy" element={<RefundPolicy />} />
          <Route path="/test-stripe" element={<TestStripeConfig />} />
          <Route path="/admin/login" element={<AdminLogin />} />
          <Route path="/admin/settings" element={<AdminSettings />} />
          <Route path="/admin" element={<AdminDashboard />} />
          <Route path="/settings" element={
            <HelpTipsProvider>
              <HoverHelpProvider>
                <UserSettings />
              </HoverHelpProvider>
            </HelpTipsProvider>
          } />
          <Route path="/*" element={
            <HelpTipsProvider>
              <HoverHelpProvider>
                <App />
              </HoverHelpProvider>
            </HelpTipsProvider>
          } />
        </Routes>
        <CookieConsent />
      </ProgressProvider>
    </SubscriptionProvider>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <BrowserRouter>
        <AuthProvider>
          <OrganizationProvider>
            <SubscriptionProviderWrapper />
          </OrganizationProvider>
        </AuthProvider>
      </BrowserRouter>
    </ErrorBoundary>
  </StrictMode>
);
