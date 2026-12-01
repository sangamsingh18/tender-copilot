import { Navigate, Outlet, useLocation } from 'react-router-dom';
import Button from '../components/ui/Button.jsx';
import { ErrorAlert, LoadingState } from '../components/ui/States.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { logout } from '../services/auth.js';
import { clearSession } from '../services/auth-session.js';

function AuthGate({ adminOnly }) {
  const { status, error, isAdmin } = useAuth();
  const location = useLocation();

  if (status === 'loading') {
    return <LoadingState fullScreen label="Checking your session…" />;
  }

  if (status === 'error') {
    return (
      <div className="mx-auto mt-24 max-w-lg space-y-4 px-4">
        <ErrorAlert
          message={error || 'Your profile could not be loaded.'}
          onRetry={() => window.location.reload()}
        />
        <Button
          variant="secondary"
          onClick={() => {
            clearSession();
            logout();
          }}
        >
          Sign out
        </Button>
      </div>
    );
  }

  if (status !== 'authenticated') {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  if (adminOnly && !isAdmin) {
    return <Navigate to="/dashboard" replace />;
  }

  return <Outlet />;
}

export function ProtectedRoute() {
  return <AuthGate adminOnly={false} />;
}

export function AdminRoute() {
  return <AuthGate adminOnly />;
}

export function PublicOnlyRoute() {
  const { status, isAdmin } = useAuth();
  if (status === 'loading') return <LoadingState fullScreen label="Checking your session…" />;
  if (status === 'authenticated') {
    return <Navigate to={isAdmin ? '/admin' : '/dashboard'} replace />;
  }
  return <Outlet />;
}
