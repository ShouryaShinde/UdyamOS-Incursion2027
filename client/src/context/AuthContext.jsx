import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  getMeRequest,
  loginRequest,
  logoutRequest,
  registerRequest,
  updateMeRequest,
} from '../services/api';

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

  const persistSession = useCallback((res) => {
    const next = { token: res.token, user: res.user };
    setSession(next);
    try {
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(next));
    } catch {
      return next;
    }
    return next;
  }, []);

  const clearSession = useCallback(() => {
    setSession(null);
    try {
      localStorage.removeItem(AUTH_STORAGE_KEY);
    } catch {
      return undefined;
    }
  }, []);

  useEffect(() => {
    if (!session?.token) return undefined;
    let active = true;
    getMeRequest()
      .then((freshUser) => {
        if (!active || !freshUser) return;
        setSession((prev) => {
          if (!prev?.token) return prev;
          const next = { token: prev.token, user: freshUser };
          try {
            localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(next));
          } catch {
            return next;
          }
          return next;
        });
      })
      .catch((err) => {
        if (!active) return;
        if (err?.response?.status === 401 || err?.response?.status === 403) {
          clearSession();
        }
      });

    return () => {
      active = false;
    };
  }, [session?.token, clearSession]);

  const login = useCallback(async ({ email, phone, password }) => {
    const res = await loginRequest({ email, phone, password });
    return persistSession(res);
  }, [persistSession]);

  const register = useCallback(async (payload) => {
    const res = await registerRequest(payload);
    return persistSession(res);
  }, [persistSession]);

  const updateProfile = useCallback(async (payload) => {
    const updatedUser = await updateMeRequest(payload);
    setSession((prev) => {
      if (!prev?.token) return prev;
      const next = { token: prev.token, user: updatedUser };
      try {
        localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(next));
      } catch {
        return next;
      }
      return next;
    });
    return updatedUser;
  }, []);

  const logout = useCallback(() => {
    logoutRequest();
    clearSession();
  }, [clearSession]);

  const value = useMemo(
    () => ({
      user: session?.user || null,
      token: session?.token || null,
      isAuthenticated: Boolean(session?.token && session?.user),
      login,
      register,
      updateProfile,
      logout,
    }),
    [session, login, register, updateProfile, logout]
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
