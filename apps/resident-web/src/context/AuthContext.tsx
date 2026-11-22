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

export type AuthPortal = 'RESIDENT' | 'STAFF' | 'ADMIN';

interface AuthContextType {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  isStaff: boolean;
  isAdmin: boolean;
  isResident: boolean;
  isStaffOrAdmin: boolean;
  login: (email: string, pass: string, portal?: AuthPortal) => Promise<{ user: User; token: string }>;
  register: (
    email: string,
    pass: string,
    name?: string,
    extra?: { avatar?: string; phone?: string; community?: string; bio?: string }
  ) => Promise<void>;
  updateUser: (data: Partial<User>) => Promise<void>;
  logout: (portal?: AuthPortal | unknown) => void;
}

const STORAGE_KEYS: Record<AuthPortal, { token: string; user: string }> = {
  RESIDENT: { token: 'wardsignal_token', user: 'wardsignal_user' },
  STAFF: { token: 'fix9ja_staff_token', user: 'fix9ja_staff_user' },
  ADMIN: { token: 'fix9ja_admin_token', user: 'fix9ja_admin_user' }
};

function detectPortalFromPath(pathname?: string): AuthPortal {
  const path = pathname || (typeof window !== 'undefined' ? window.location.pathname : '');
  if (path.startsWith('/admin') || path.startsWith('/agency/admin')) return 'ADMIN';
  if (path.startsWith('/staff')) return 'STAFF';
  if (path.startsWith('/agency')) {
    if (typeof window !== 'undefined') {
      if (localStorage.getItem(STORAGE_KEYS.ADMIN.token)) return 'ADMIN';
      if (localStorage.getItem(STORAGE_KEYS.STAFF.token)) return 'STAFF';
    }
    return 'STAFF';
  }
  return 'RESIDENT';
}

function readScopedSession(portal: AuthPortal): { token: string | null; user: User | null; activePortal: AuthPortal } {
  if (typeof window === 'undefined') return { token: null, user: null, activePortal: portal };
  const tryOrder: AuthPortal[] =
    portal === 'ADMIN'
      ? ['ADMIN', 'RESIDENT']
      : portal === 'STAFF'
      ? ['STAFF', 'RESIDENT']
      : ['RESIDENT', 'ADMIN', 'STAFF'];

  for (const scope of tryOrder) {
    const keys = STORAGE_KEYS[scope];
    const t = localStorage.getItem(keys.token);
    const u = localStorage.getItem(keys.user);
    if (t && u) {
      try {
        const parsed: User = JSON.parse(u);
        if (scope === 'RESIDENT' && portal === 'ADMIN' && !['ADMIN', 'SUPERADMIN'].includes(parsed.role)) {
          continue;
        }
        if (scope === 'RESIDENT' && portal === 'STAFF' && !['STAFF', 'SUPERVISOR', 'MODERATOR', 'ADMIN', 'SUPERADMIN'].includes(parsed.role)) {
          continue;
        }
        return { token: t, user: parsed, activePortal: scope };
      } catch {}
    }
  }
  return { token: null, user: null, activePortal: portal };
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

    const portal = detectPortalFromPath();
    const { token: savedToken, user: parsed, activePortal } = readScopedSession(portal);

    if (savedToken && parsed) {
      try {
        const cachedAvatar = getPersistentAvatar(parsed);
        if (cachedAvatar) parsed.avatar = cachedAvatar;
        setToken(savedToken);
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
              const keys = STORAGE_KEYS[activePortal];
              safeSetItem(keys.token, savedToken);
              safeSaveUser(keys.user, merged);

              if (!res.user.avatar && bestAvatar) {
                api.auth.updateProfile({ avatar: bestAvatar }).catch(() => {});
              }
            }
          })
          .catch((err) => {
            if (err?.response?.status === 401) {
              logout(activePortal);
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

  const login = async (email: string, pass: string, portal?: AuthPortal) => {
    const data = await api.auth.login({ email, password: pass });
    const incomingUser: User = data.user;
    const bestAvatar = incomingUser.avatar || getPersistentAvatar(incomingUser);
    if (bestAvatar) incomingUser.avatar = bestAvatar;
    savePersistentAvatar(incomingUser);

    const targetPortal: AuthPortal =
      portal ||
      (['ADMIN', 'SUPERADMIN'].includes(incomingUser.role)
        ? 'ADMIN'
        : ['STAFF', 'SUPERVISOR', 'MODERATOR'].includes(incomingUser.role)
        ? 'STAFF'
        : 'RESIDENT');

    const keys = STORAGE_KEYS[targetPortal];
    safeSetItem(keys.token, data.token);
    safeSaveUser(keys.user, incomingUser);
    setToken(data.token);
    setUser(incomingUser);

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
    safeSetItem('wardsignal_token', data.token);
    safeSaveUser('wardsignal_user', newUser);
    setToken(data.token);
    setUser(newUser);
  };

  const updateUser = async (data: Partial<User>) => {
    const activePortal = detectPortalFromPath();
    const keys = STORAGE_KEYS[activePortal];
    setUser((prev) => {
      if (!prev) return null;
      const updated = { ...prev, ...data };
      savePersistentAvatar(updated);
      safeSaveUser(keys.user, updated);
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
          safeSaveUser(keys.user, merged);
          return merged;
        });
      }
    } catch (err) {
      console.warn('Profile sync to server completed with offline fallback', err);
    }
  };

  const logout = (portal?: AuthPortal | unknown) => {
    const targetPortal: AuthPortal =
      typeof portal === 'string' && (portal === 'RESIDENT' || portal === 'STAFF' || portal === 'ADMIN')
        ? portal
        : detectPortalFromPath();
    const keys = STORAGE_KEYS[targetPortal];
    try {
      localStorage.removeItem(keys.token);
      localStorage.removeItem(keys.user);
      if (targetPortal === 'STAFF') {
        localStorage.removeItem('wardsignal_staff_token');
        localStorage.removeItem('wardsignal_staff_user');
      }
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
