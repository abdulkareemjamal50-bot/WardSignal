import React, { createContext, useContext, useState, useEffect } from 'react';
import { api } from '../api/client';

export interface StaffUser {
  id: string;
  email: string;
  role: string;
  name?: string;
}

interface AuthContextType {
  user: StaffUser | null;
  token: string | null;
  isLoading: boolean;
  login: (email: string, pass: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<StaffUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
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
    const isAuthorizedRole = ['STAFF', 'SUPERVISOR', 'MODERATOR', 'ADMIN'].includes(data.user.role);
    if (!isAuthorizedRole) {
      throw new Error('Access denied. Official municipal staff or administrator clearance required for agency desk.');
    }
    setToken(data.token);
    setUser(data.user);
    localStorage.setItem('wardsignal_staff_token', data.token);
    localStorage.setItem('wardsignal_staff_user', JSON.stringify(data.user));
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('wardsignal_staff_token');
    localStorage.removeItem('wardsignal_staff_user');
  };

  return (
    <AuthContext.Provider value={{ user, token, isLoading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
};
