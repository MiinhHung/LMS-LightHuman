'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import type { RoleCode } from '@/lib/shared';
import {
  ApiError,
  apiFetch,
  clearStoredTokens,
  endSession,
  getStoredTokens,
  setStoredTokens,
} from './api';

export interface UserProfileData {
  id: string;
  email: string;
  fullName: string;
  avatarUrl?: string | null;
  roles: RoleCode[];
  profile?: {
    employeeCode?: string | null;
    jobTitle?: string | null;
    employmentStatus?: string;
    phone?: string | null;
    department?: { id: string; code: string; name: string } | null;
    manager?: { id: string; fullName: string; email: string } | null;
  } | null;
}

interface AuthContextValue {
  user: UserProfileData | null;
  loading: boolean;
  /** the server could not be reached: the session is kept, offer a retry */
  unreachable: boolean;
  isAdminOrHr: boolean;
  isMentor: boolean;
  login: (email: string, password: string) => Promise<UserProfileData>;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [unreachable, setUnreachable] = useState(false);

  const refreshUser = useCallback(async () => {
    const { accessToken } = getStoredTokens();
    if (!accessToken) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const me = await apiFetch<UserProfileData>('/auth/me');
      setUser(me);
      setUnreachable(false);
    } catch (err) {
      // Only a rejected session signs the user out; an outage keeps the tokens.
      if (err instanceof ApiError && err.status === 401) {
        clearStoredTokens();
        setUser(null);
        setUnreachable(false);
      } else {
        setUnreachable(true);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const login = async (email: string, password: string) => {
    const data = await apiFetch<{
      accessToken: string;
      refreshToken: string;
      user: UserProfileData;
    }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setStoredTokens(data.accessToken, data.refreshToken);
    setUser(data.user);
    setUnreachable(false);
    return data.user;
  };

  const logout = () => {
    endSession().finally(() => {
      setUser(null);
      window.location.href = '/login';
    });
  };

  const roles = user?.roles || [];
  const isAdminOrHr = roles.includes('ADMIN') || roles.includes('HR_ADMIN');
  const isMentor = isAdminOrHr || roles.includes('MENTOR');

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        unreachable,
        isAdminOrHr,
        isMentor,
        login,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth phải được sử dụng bên trong AuthProvider');
  }
  return ctx;
}
