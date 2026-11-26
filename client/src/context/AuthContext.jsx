import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import api, { AUTH_EXPIRED_EVENT, TOKEN_KEY, tokenStore } from '../api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => tokenStore.get());
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(token));

  const logout = useCallback(() => {
    tokenStore.clear();
    setToken(null);
    setUser(null);
  }, []);

  // The API rejected the token (401): the interceptor already cleared it; sync React state.
  // Also sync logins/logouts made in other tabs.
  useEffect(() => {
    const onExpired = () => {
      setToken(null);
      setUser(null);
    };
    const onStorage = (e) => {
      if (e.key === TOKEN_KEY || e.key === null) setToken(tokenStore.get());
    };
    window.addEventListener(AUTH_EXPIRED_EVENT, onExpired);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(AUTH_EXPIRED_EVENT, onExpired);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  // Validate a stored token on load. A 401 is handled by the interceptor (token cleared);
  // network errors or a cold-starting API keep the session instead of logging the user out.
  useEffect(() => {
    if (!token) {
      setLoading(false);
      return;
    }
    if (user) return;
    let cancelled = false;
    setLoading(true);
    api
      .get('/auth/me')
      .then(({ data }) => !cancelled && setUser(data.user))
      .catch(() => {})
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [token, user]);

  const saveSession = useCallback(({ token: t, user: u }) => {
    tokenStore.set(t);
    setUser(u);
    setToken(t);
  }, []);

  const login = useCallback(
    async (email, password) => saveSession((await api.post('/auth/login', { email, password })).data),
    [saveSession]
  );

  const signup = useCallback(
    async (email, password) => saveSession((await api.post('/auth/signup', { email, password })).data),
    [saveSession]
  );

  const value = useMemo(
    () => ({ token, user, loading, isAuthenticated: Boolean(token), login, signup, logout }),
    [token, user, loading, login, signup, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
