import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  AUTH_TOKEN_KEY,
  clearClientScanState,
  fetchCurrentUser,
  loginUser,
  logoutUser,
  setUnauthorizedHandler,
  signupUser,
} from '../api/client.js';
import { buildLoginRedirectUrl } from '../utils/safeRedirect.js';

const AuthContext = createContext(null);

function readStoredToken() {
  try {
    const raw = (localStorage.getItem(AUTH_TOKEN_KEY) || '').trim();
    if (!raw || raw === 'null' || raw === 'undefined') {
      if (raw) localStorage.removeItem(AUTH_TOKEN_KEY);
      return '';
    }
    return raw;
  } catch {
    return '';
  }
}

export function AuthProvider({ children }) {
  const navigate = useNavigate();
  const location = useLocation();
  const pathRef = useRef(location.pathname);
  const skipNextMeFetchRef = useRef(false);

  useEffect(() => {
    pathRef.current = location.pathname;
  }, [location.pathname]);

  const [token, setToken] = useState(readStoredToken);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(() => Boolean(readStoredToken()));

  const clearSession = useCallback((notifyExpired = false) => {
    try {
      localStorage.removeItem(AUTH_TOKEN_KEY);
    } catch {
      // ignore
    }
    clearClientScanState();
    skipNextMeFetchRef.current = false;
    setToken('');
    setUser(null);
    setLoading(false);
    if (notifyExpired) {
      toast.error('Your session expired. Please log in again.');
    }
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      const nextTarget = pathRef.current;
      clearSession(true);
      if (nextTarget !== '/login' && nextTarget !== '/signup') {
        navigate(buildLoginRedirectUrl(nextTarget), { replace: true });
      }
    });
    return () => setUnauthorizedHandler(null);
  }, [clearSession, navigate]);

  useEffect(() => {
    if (!token) {
      setUser(null);
      setLoading(false);
      return undefined;
    }

    if (skipNextMeFetchRef.current) {
      skipNextMeFetchRef.current = false;
      return undefined;
    }

    let cancelled = false;
    setLoading(true);

    fetchCurrentUser()
      .then((me) => {
        if (!cancelled) {
          if (!me || !me.id) {
            clearSession(false);
          } else {
            setUser(me);
            setLoading(false);
          }
        }
      })
      .catch(() => {
        if (!cancelled) {
          clearSession(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [token, clearSession]);

  const applyAuthData = useCallback((data) => {
    // Always wipe any prior scan state/guest tokens when a user logs in or signs up
    clearClientScanState();
    try {
      localStorage.setItem(AUTH_TOKEN_KEY, data.token);
    } catch {
      // ignore
    }
    skipNextMeFetchRef.current = true;
    setToken(data.token);
    setUser(data.user);
    setLoading(false);
    return data.user;
  }, []);

  const login = useCallback(
    async (credentials) => {
      const data = await loginUser(credentials);
      return applyAuthData(data);
    },
    [applyAuthData]
  );

  const signup = useCallback(
    async (payload) => {
      const data = await signupUser(payload);
      return applyAuthData(data);
    },
    [applyAuthData]
  );

  const logout = useCallback(async () => {
    const activeToken = token;
    // Clear localStorage and React state immediately before notifying server
    clearSession(false);
    if (activeToken) {
      try {
        await logoutUser();
      } catch {
        // Stateless JWT logout already completed locally
      }
    }
  }, [token, clearSession]);

  const value = useMemo(
    () => ({
      user,
      token,
      loading,
      isAuthenticated: Boolean(user && token),
      isAdmin: Boolean(user && token && user.role === 'admin'),
      login,
      signup,
      logout,
    }),
    [user, token, loading, login, signup, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return ctx;
}
