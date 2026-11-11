import React, { createContext, useContext, useState, useEffect } from 'react';
import { api } from '../api/client';

export interface User {
  id: string;
  email: string;
  role: string;
  name?: string;
  avatar?: string;
  phone?: string;
  community?: string;
  bio?: string;
  departmentId?: string;
  departmentName?: string;
  position?: string;
  employeeCode?: string;
  createdAt?: string;
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  isStaff: boolean;
  isAdmin: boolean;
  isResident: boolean;
  isStaffOrAdmin: boolean;
  login: (email: string, pass: string) => Promise<{ user: User; token: string }>;
  register: (
    email: string,
    pass: string,
    name?: string,
    extra?: { avatar?: string; phone?: string; community?: string; bio?: string }
  ) => Promise<void>;
  updateUser: (data: Partial<User>) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    // Check if token was passed via URL SSO
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const ssoToken = params.get('sso_token');
      const ssoUser = params.get('sso_user');
      if (ssoToken && ssoUser) {
        try {
          const parsedUser = JSON.parse(ssoUser);
          localStorage.setItem('wardsignal_token', ssoToken);
          localStorage.setItem('wardsignal_user', JSON.stringify(parsedUser));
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

    const savedToken =
      localStorage.getItem('wardsignal_token') ||
      localStorage.getItem('wardsignal_staff_token');
    const savedUser =
      localStorage.getItem('wardsignal_user') ||
      localStorage.getItem('wardsignal_staff_user');

    if (savedToken && savedUser) {
      try {
        setToken(savedToken);
        const parsed: User = JSON.parse(savedUser);
        setUser(parsed);

        // Verify with server in background to ensure role is fresh & verified from DB
        api.auth
          .getMe()
          .then((res) => {
            if (res.user) {
              const merged: User = {
                ...parsed,
                ...res.user,
                avatar: res.user.avatar || parsed.avatar,
                phone: res.user.phone || parsed.phone,
                community: res.user.community || parsed.community,
                bio: res.user.bio || parsed.bio
              };
              setUser(merged);
              localStorage.setItem('wardsignal_token', savedToken);
              localStorage.setItem('wardsignal_user', JSON.stringify(merged));
            }
          })
          .catch(() => {
            logout();
          })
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
    setToken(data.token);
    setUser(data.user);
    localStorage.setItem('wardsignal_token', data.token);
    localStorage.setItem('wardsignal_user', JSON.stringify(data.user));
    // Also keep staff key populated for backward compatibility with cached scripts
    localStorage.setItem('wardsignal_staff_token', data.token);
    localStorage.setItem('wardsignal_staff_user', JSON.stringify(data.user));
    return { user: data.user as User, token: data.token as string };
  };

  const register = async (
    email: string,
    pass: string,
    name?: string,
    extra?: { avatar?: string; phone?: string; community?: string; bio?: string }
  ) => {
    const data = await api.auth.register({
      email,
      password: pass,
      name,
      avatar: extra?.avatar,
      phone: extra?.phone,
      community: extra?.community,
      bio: extra?.bio
    });
    setToken(data.token);
    setUser(data.user);
    localStorage.setItem('wardsignal_token', data.token);
    localStorage.setItem('wardsignal_user', JSON.stringify(data.user));
  };

  const updateUser = async (data: Partial<User>) => {
    setUser((prev) => {
      if (!prev) return null;
      const updated = { ...prev, ...data };
      localStorage.setItem('wardsignal_user', JSON.stringify(updated));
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
          localStorage.setItem('wardsignal_user', JSON.stringify(merged));
          return merged;
        });
      }
    } catch (err) {
      console.warn('Profile sync to server completed with offline fallback', err);
    }
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('wardsignal_token');
    localStorage.removeItem('wardsignal_user');
    localStorage.removeItem('wardsignal_staff_token');
    localStorage.removeItem('wardsignal_staff_user');
  };

  const isStaff = user ? ['STAFF', 'SUPERVISOR', 'MODERATOR'].includes(user.role) : false;
  const isAdmin = user ? ['ADMIN', 'SUPERADMIN'].includes(user.role) : false;
  const isResident = user ? user.role === 'RESIDENT' : false;
  const isStaffOrAdmin = isStaff || isAdmin;

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isLoading,
        isStaff,
        isAdmin,
        isResident,
        isStaffOrAdmin,
        login,
        register,
        updateUser,
        logout
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
};
