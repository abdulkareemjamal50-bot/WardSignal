import React, { createContext, useContext, useState, useEffect } from 'react';
import { api } from '../api/client';
import {
  consumeGoogleRedirectIdToken,
  signInWithGoogleWeb,
  signOutFirebaseWeb,
} from '../lib/firebase';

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
  loginWithGoogle: () => Promise<{ user: User; token: string } | null>;
  register: (
    email: string,
    pass: string,
    name?: string,
    extra?: { avatar?: string; phone?: string; community?: string; bio?: string }
  ) => Promise<void>;
  updateUser: (data: Partial<User>) => Promise<void>;
  logout: () => void;
}

function safeSetItem(key: string, value: string) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(key, value);
  } catch {}
}

function safeSaveUser(key: string, u: User) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(key, JSON.stringify(u));
  } catch {
    try {
      const compact: User = {
        ...u,
        avatar: u.avatar && u.avatar.startsWith('data:') ? undefined : u.avatar
      };
      localStorage.setItem(key, JSON.stringify(compact));
    } catch {}
  }
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function savePersistentAvatar(u: Partial<User> | null | undefined) {
  if (typeof window === 'undefined' || !u) return;
  if (u.avatar && u.avatar.trim() && u.avatar.length < 400000) {
    if (u.id) safeSetItem(`fix9ja_avatar_${u.id}`, u.avatar);
    if (u.email) safeSetItem(`fix9ja_avatar_${u.email.toLowerCase()}`, u.avatar);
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
          safeSetItem('wardsignal_token', ssoToken);
          safeSaveUser('wardsignal_user', parsedUser);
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
              safeSetItem('wardsignal_token', savedToken);
              safeSaveUser('wardsignal_user', merged);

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
      consumeGoogleRedirectIdToken()
        .then(async (redirectIdToken) => {
          if (redirectIdToken) {
            const data = await api.auth.firebaseLogin(redirectIdToken);
            const incomingUser: User = data.user;
            const bestAvatar = incomingUser.avatar || getPersistentAvatar(incomingUser);
            if (bestAvatar) incomingUser.avatar = bestAvatar;
            savePersistentAvatar(incomingUser);
            safeSetItem('wardsignal_token', data.token);
            safeSaveUser('wardsignal_user', incomingUser);
            safeSetItem('wardsignal_staff_token', data.token);
            safeSaveUser('wardsignal_staff_user', incomingUser);
            setToken(data.token);
            setUser(incomingUser);
          }
        })
        .catch(() => {})
        .finally(() => setIsLoading(false));
    }
  }, []);

  const login = async (email: string, pass: string) => {
    const data = await api.auth.login({ email, password: pass });
    const incomingUser: User = data.user;
    const bestAvatar = incomingUser.avatar || getPersistentAvatar(incomingUser);
    if (bestAvatar) incomingUser.avatar = bestAvatar;
    savePersistentAvatar(incomingUser);

    safeSetItem('wardsignal_token', data.token);
    safeSaveUser('wardsignal_user', incomingUser);
    safeSetItem('wardsignal_staff_token', data.token);
    safeSaveUser('wardsignal_staff_user', incomingUser);
    setToken(data.token);
    setUser(incomingUser);

    if (!data.user.avatar && bestAvatar) {
      api.auth.updateProfile({ avatar: bestAvatar }).catch(() => {});
    }
    return { user: incomingUser, token: data.token as string };
  };

  const loginWithGoogle = async () => {
    const idToken = await signInWithGoogleWeb();
    if (!idToken) return null;
    const data = await api.auth.firebaseLogin(idToken);
    const incomingUser: User = data.user;
    const bestAvatar = incomingUser.avatar || getPersistentAvatar(incomingUser);
    if (bestAvatar) incomingUser.avatar = bestAvatar;
    savePersistentAvatar(incomingUser);

    safeSetItem('wardsignal_token', data.token);
    safeSaveUser('wardsignal_user', incomingUser);
    safeSetItem('wardsignal_staff_token', data.token);
    safeSaveUser('wardsignal_staff_user', incomingUser);
    setToken(data.token);
    setUser(incomingUser);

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
    safeSetItem('wardsignal_token', data.token);
    safeSaveUser('wardsignal_user', newUser);
    setToken(data.token);
    setUser(newUser);
  };

  const updateUser = async (data: Partial<User>) => {
    const res = await api.auth.updateProfile({
      name: data.name,
      avatar: data.avatar,
      phone: data.phone,
      community: data.community,
      bio: data.bio
    });
    if (res?.user) {
      setUser((prev) => {
        const bestAvatar =
          res.user.avatar !== undefined
            ? res.user.avatar
            : (data.avatar ?? prev?.avatar ?? getPersistentAvatar(res.user));
        const merged = { ...(prev || {}), ...res.user, avatar: bestAvatar };
        savePersistentAvatar(merged);
        safeSaveUser('wardsignal_user', merged);
        safeSaveUser('wardsignal_staff_user', merged);
        return merged;
      });
    }
  };

  const logout = () => {
    signOutFirebaseWeb().catch(() => {});
    try {
      localStorage.removeItem('wardsignal_token');
      localStorage.removeItem('wardsignal_user');
      localStorage.removeItem('wardsignal_staff_token');
      localStorage.removeItem('wardsignal_staff_user');
      localStorage.removeItem('fix9ja_staff_token');
      localStorage.removeItem('fix9ja_staff_user');
      localStorage.removeItem('fix9ja_admin_token');
      localStorage.removeItem('fix9ja_admin_user');
    } catch {}
    setToken(null);
    setUser(null);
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
        loginWithGoogle,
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
