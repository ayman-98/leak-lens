import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import {
  AUTH_TOKEN_KEY,
  clearClientScanState,
  fetchCurrentUser,
  loginUser,
  logoutUser,
  setUnauthorizedHandler,
  signupUser,
} from '../api/client.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => {
    try {
      return localStorage.getItem(AUTH_TOKEN_KEY) || '';
    } catch {
      return '';
    }
  });
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(token));

  const clearSession = useCallback((notifyExpired = false) => {
    try {
      localStorage.removeItem(AUTH_TOKEN_KEY);
    } catch {
      // ignore
    }
    clearClientScanState();
    setToken('');
    setUser(null);
    setLoading(false);
    if (notifyExpired) {
      toast.error('Your session expired. Please log in again.');
    }
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => clearSession(true));
    return () => setUnauthorizedHandler(null);
  }, [clearSession]);

  useEffect(() => {
    if (!token) {
      setUser(null);
      setLoading(false);
      return undefined;
    }

    let cancelled = false;
    setLoading(true);

    fetchCurrentUser()
      .then((me) => {
        if (!cancelled) {
          setUser(me);
          setLoading(false);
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
    try {
      if (token) {
        await logoutUser();
      }
    } catch {
      // Stateless JWT logout proceeds locally even if request fails
    } finally {
      clearSession(false);
    }
  }, [token, clearSession]);

  const value = useMemo(
    () => ({
      user,
      token,
      loading,
      isAuthenticated: Boolean(user && token),
      isAdmin: user?.role === 'admin',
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
