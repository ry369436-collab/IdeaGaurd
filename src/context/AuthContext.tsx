import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { apiRequest, getAuthToken, setAuthToken } from '../lib/api';
import type { UserProfile, UserRole } from '../lib/types';

interface AuthContextValue {
  user: UserProfile | null;
  profile: UserProfile | null;
  loading: boolean;
  authError: string | null;
  showAuthModal: boolean;
  openAuthModal: () => void;
  closeAuthModal: () => void;
  login: (email: string, password: string) => Promise<UserProfile>;
  register: (payload: {
    name: string;
    email: string;
    password: string;
    role: UserRole;
    rollNumber?: string;
  }) => Promise<UserProfile>;
  logOut: () => void;
  updateProfileInfo: (name: string, rollNumber?: string) => Promise<UserProfile>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [showAuthModal, setShowAuthModal] = useState(false);

  useEffect(() => {
    const token = getAuthToken();
    if (!token) {
      setLoading(false);
      return;
    }
    apiRequest<{ user: UserProfile }>('/api/auth/me')
      .then((res) => setUser(res.user))
      .catch(() => {
        setAuthToken(null);
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const login = useCallback(async (email: string, password: string): Promise<UserProfile> => {
    setAuthError(null);
    try {
      const res = await apiRequest<{ token: string; user: UserProfile }>('/api/auth/login', {
        method: 'POST',
        requireAuth: false,
        body: JSON.stringify({ email, password }),
      });
      setAuthToken(res.token);
      setUser(res.user);
      setShowAuthModal(false);
      return res.user;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to sign in.';
      setAuthError(msg);
      throw err;
    }
  }, []);

  const register = useCallback(
    async (payload: {
      name: string;
      email: string;
      password: string;
      role: UserRole;
      rollNumber?: string;
    }): Promise<UserProfile> => {
      setAuthError(null);
      try {
        const res = await apiRequest<{ token: string; user: UserProfile }>('/api/auth/register', {
          method: 'POST',
          requireAuth: false,
          body: JSON.stringify(payload),
        });
        setAuthToken(res.token);
        setUser(res.user);
        setShowAuthModal(false);
        return res.user;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to create account.';
        setAuthError(msg);
        throw err;
      }
    },
    []
  );

  const logOut = useCallback(() => {
    setAuthToken(null);
    setUser(null);
  }, []);

  const updateProfileInfo = useCallback(async (name: string, rollNumber?: string): Promise<UserProfile> => {
    const res = await apiRequest<{ user: UserProfile }>('/api/auth/me', {
      method: 'PATCH',
      body: JSON.stringify({ name, rollNumber }),
    });
    setUser(res.user);
    return res.user;
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        profile: user,
        loading,
        authError,
        showAuthModal,
        openAuthModal: () => {
          setAuthError(null);
          setShowAuthModal(true);
        },
        closeAuthModal: () => {
          setAuthError(null);
          setShowAuthModal(false);
        },
        login,
        register,
        logOut,
        updateProfileInfo,
        clearAuthError: () => setAuthError(null),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
