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

function savePersistentAvatar(u: Partial<User> | null | undefined) {
  if (typeof window === 'undefined' || !u) return;
  if (u.avatar && u.avatar.trim()) {
    try {
      if (u.id) localStorage.setItem(`fix9ja_avatar_${u.id}`, u.avatar);
      if (u.email) localStorage.setItem(`fix9ja_avatar_${u.email.toLowerCase()}`, u.avatar);
    } catch {}
  }
}

function getPersistentAvatar(u: Partial<User> | null | undefined): string | undefined {
  if (typeof window === 'undefined' || !u) return undefined;
  if (u.avatar && u.avatar.trim()) return u.avatar;
  try {
    if (u.id) {
      const byId = localStorage.getItem(`fix9ja_avatar_${u.id}`);
      if (byId && byId.trim()) return byId;
    }
    if (u.email) {
      const byEmail = localStorage.getItem(`fix9ja_avatar_${u.email.toLowerCase()}`);
      if (byEmail && byEmail.trim()) return byEmail;
    }
  } catch {}
  return undefined;
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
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
          const restoredAvatar = getPersistentAvatar(parsedUser);
          if (restoredAvatar) parsedUser.avatar = restoredAvatar;
          savePersistentAvatar(parsedUser);
          localStorage.setItem('wardsignal_token', ssoToken);
          localStorage.setItem('wardsignal_user', JSON.stringify(parsedUser));
          setToken(ssoToken);
          setUser(parsedUser);
          window.history.replaceState({}, '', window.location.pathname);
          setIsLoading(false);
          return;
        } catch {}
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
        const cachedAvatar = getPersistentAvatar(parsed);
        if (cachedAvatar) parsed.avatar = cachedAvatar;
        setUser(parsed);

        api.auth
          .getMe()
          .then((res) => {
            if (res.user) {
              const bestAvatar =
                res.user.avatar ||
                parsed.avatar ||
                getPersistentAvatar(res.user) ||
                getPersistentAvatar(parsed);
              const merged: User = {
                ...parsed,
                ...res.user,
                avatar: bestAvatar,
                phone: res.user.phone || parsed.phone,
                community: res.user.community || parsed.community,
                bio: res.user.bio || parsed.bio
              };
              savePersistentAvatar(merged);
              setUser(merged);
              localStorage.setItem('wardsignal_token', savedToken);
              localStorage.setItem('wardsignal_user', JSON.stringify(merged));

              // If server lost or lacked avatar while local storage had it, sync it back to DB
              if (!res.user.avatar && bestAvatar) {
                api.auth.updateProfile({ avatar: bestAvatar }).catch(() => {});
              }
            }
          })
          .catch((err) => {
            if (err?.response?.status === 401) {
              logout();
            }
          })
          .finally(() => setIsLoading(false));
      } catch {
        setIsLoading(false);
      }
    } else {
      setIsLoading(false);
    }
  }, []);

  const login = async (email: string, pass: string) => {
    const data = await api.auth.login({ email, password: pass });
    const incomingUser: User = data.user;
    const bestAvatar = incomingUser.avatar || getPersistentAvatar(incomingUser);
    if (bestAvatar) incomingUser.avatar = bestAvatar;
    savePersistentAvatar(incomingUser);

    setToken(data.token);
    setUser(incomingUser);
    localStorage.setItem('wardsignal_token', data.token);
    localStorage.setItem('wardsignal_user', JSON.stringify(incomingUser));
    localStorage.setItem('wardsignal_staff_token', data.token);
    localStorage.setItem('wardsignal_staff_user', JSON.stringify(incomingUser));

    if (!data.user.avatar && bestAvatar) {
      api.auth.updateProfile({ avatar: bestAvatar }).catch(() => {});
    }
    return { user: incomingUser, token: data.token as string };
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
    const newUser: User = {
      ...data.user,
      avatar: data.user?.avatar || extra?.avatar
    };
    savePersistentAvatar(newUser);
    setToken(data.token);
    setUser(newUser);
    localStorage.setItem('wardsignal_token', data.token);
    localStorage.setItem('wardsignal_user', JSON.stringify(newUser));
  };

  const updateUser = async (data: Partial<User>) => {
    setUser((prev) => {
      if (!prev) return null;
      const updated = { ...prev, ...data };
      savePersistentAvatar(updated);
      localStorage.setItem('wardsignal_user', JSON.stringify(updated));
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
          const bestAvatar = res.user.avatar || data.avatar || prev?.avatar || getPersistentAvatar(res.user);
          const merged = { ...(prev || {}), ...res.user, avatar: bestAvatar };
          savePersistentAvatar(merged);
          localStorage.setItem('wardsignal_user', JSON.stringify(merged));
          localStorage.setItem('wardsignal_staff_user', JSON.stringify(merged));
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
