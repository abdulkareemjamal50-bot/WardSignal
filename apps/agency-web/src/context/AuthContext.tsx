import React, { createContext, useContext, useState, useEffect } from 'react';
import { api } from '../api/client';

export interface StaffUser {
  id: string;
  email: string;
  role: string;
  name?: string;
  avatar?: string;
  phone?: string;
  community?: string;
  bio?: string;
}

interface AuthContextType {
  user: StaffUser | null;
  token: string | null;
  isLoading: boolean;
  login: (email: string, pass: string) => Promise<{ user: StaffUser; token: string }>;
  updateUser: (data: Partial<StaffUser>) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<StaffUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const ssoToken = params.get('sso_token');
      const ssoUser = params.get('sso_user');
      if (ssoToken && ssoUser) {
        try {
          const parsedUser = JSON.parse(ssoUser);
          localStorage.setItem('wardsignal_staff_token', ssoToken);
          localStorage.setItem('wardsignal_staff_user', JSON.stringify(parsedUser));
          setToken(ssoToken);
          setUser(parsedUser);
          const cleanUrl = window.location.pathname;
          window.history.replaceState({}, '', cleanUrl);
          setIsLoading(false);
          return;
        } catch (e) {
          // ignore
        }
      }
    }

    const savedToken = localStorage.getItem('wardsignal_staff_token');
    const savedUser = localStorage.getItem('wardsignal_staff_user');

    if (savedToken && savedUser) {
      try {
        setToken(savedToken);
        setUser(JSON.parse(savedUser));
        api.auth.getMe()
          .then((res) => {
            const isAuthorizedRole = res.user && ['STAFF', 'SUPERVISOR', 'MODERATOR', 'ADMIN'].includes(res.user.role);
            if (isAuthorizedRole) {
              setUser(res.user);
              localStorage.setItem('wardsignal_staff_user', JSON.stringify(res.user));
            } else {
              logout();
            }
          })
          .catch(() => logout())
          .finally(() => setIsLoading(false));
      } catch (err) {
        logout();
        setIsLoading(false);
      }
    } else {
      setIsLoading(false);
    }
  }, []);

  const login = async (email: string, pass: string) => {
    const data = await api.auth.login({ email, password: pass });
    const isStaffOrAdmin = ['STAFF', 'SUPERVISOR', 'MODERATOR', 'ADMIN'].includes(data.user.role);
    if (isStaffOrAdmin) {
      setToken(data.token);
      setUser(data.user);
      localStorage.setItem('wardsignal_staff_token', data.token);
      localStorage.setItem('wardsignal_staff_user', JSON.stringify(data.user));
    }
    return { user: data.user as StaffUser, token: data.token as string };
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('wardsignal_staff_token');
    localStorage.removeItem('wardsignal_staff_user');
  };

  const updateUser = async (data: Partial<StaffUser>) => {
    setUser((prev) => {
      if (!prev) return null;
      const updated = { ...prev, ...data };
      localStorage.setItem('wardsignal_staff_user', JSON.stringify(updated));
      return updated;
    });
    try {
      const res = await api.auth.updateProfile({
        name: data.name,
        avatar: data.avatar,
        phone: data.phone,
        community: data.community,
        bio: data.bio
      });
      if (res?.user) {
        setUser((prev) => {
          const merged = { ...(prev || {}), ...res.user };
          localStorage.setItem('wardsignal_staff_user', JSON.stringify(merged));
          return merged;
        });
      }
    } catch (err) {
      console.warn('Staff profile sync completed with local fallback', err);
    }
  };

  return (
    <AuthContext.Provider value={{ user, token, isLoading, login, updateUser, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
};
