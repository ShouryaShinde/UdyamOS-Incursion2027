import { createContext, useContext, useMemo, useState } from 'react';
import { loginRequest } from '../services/api';

const AUTH_STORAGE_KEY = 'udyamos_auth';

const AuthContext = createContext(null);

function readStoredAuth() {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed?.user && parsed?.token) {
      return parsed;
    }
  } catch {
    return null;
  }
  return null;
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(readStoredAuth);

  const login = async ({ identifier, password }) => {
    const res = await loginRequest({ identifier, password });
    const next = { token: res.token, user: res.user };
    setSession(next);
    try {
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(next));
    } catch {
      return next;
    }
    return next;
  };

  const logout = () => {
    setSession(null);
    try {
      localStorage.removeItem(AUTH_STORAGE_KEY);
    } catch {
      return undefined;
    }
  };

  const value = useMemo(
    () => ({
      user: session?.user || null,
      token: session?.token || null,
      isAuthenticated: Boolean(session?.token && session?.user),
      login,
      logout,
    }),
    [session]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
