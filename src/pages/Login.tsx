import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useOrganization } from '../contexts/OrganizationContext';
import LoginForm from '../components/auth/LoginForm';

export default function Login() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { organization, loading } = useOrganization();

  useEffect(() => {
    if (user && !loading && organization) {
      navigate('/dashboard');
    }
  }, [user, organization, loading, navigate]);

  return (
    <div className="min-h-screen bg-gradient-primary flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <img
            src="/cdcaa044-9f49-4351-b1c0-e89676b9545e.png"
            alt="Whatnot Scanning System"
            className="h-24 w-auto mx-auto mb-4"
          />
          <h1 className="text-heading-2 text-gray-900">
            Whatnot Scanning System
          </h1>
        </div>

        <LoginForm
          onSuccess={() => navigate('/dashboard')}
          onSwitchToSignup={() => navigate('/signup')}
        />

        <div className="mt-6 text-center">
          <button
            onClick={() => navigate('/')}
            className="text-blue-600 hover:text-blue-800 text-sm font-medium transition-colors"
          >
            ← Return to Homepage
          </button>
        </div>
      </div>
    </div>
  );
}
