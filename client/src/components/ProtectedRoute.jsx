import { Loader2 } from 'lucide-react';
import { Navigate, useLocation } from 'react-router-dom';
import { REQUIRE_LOGIN } from '../config.js';
import { useAuth } from '../context/AuthContext.jsx';

const SAFE_REDIRECT_ROUTES = new Set(['/', '/scan', '/history', '/rules', '/about']);

export default function ProtectedRoute({ children, requireLogin = false }) {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();

  if (!REQUIRE_LOGIN && !requireLogin) {
    return children;
  }

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-emerald-500" />
      </div>
    );
  }

  if (!isAuthenticated) {
    const safeFrom = SAFE_REDIRECT_ROUTES.has(location.pathname) ? location.pathname : '/';
    return <Navigate to="/login" state={{ from: safeFrom }} replace />;
  }

  return children;
}
