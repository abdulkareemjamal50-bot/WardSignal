import React, { createContext, useContext, useState, useEffect } from 'react';
import { api } from '../api/client';

export interface User {
  id: string;
  email: string;
  role: string;
  name?: string;
  avatar?: string;
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  login: (email: string, pass: string) => Promise<void>;
  register: (email: string, pass: string, name?: string) => Promise<void>;
  updateUser: (data: Partial<User>) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    const savedToken = localStorage.getItem('wardsignal_token');
    const savedUser = localStorage.getItem('wardsignal_user');

    if (savedToken && savedUser) {
      try {
        setToken(savedToken);
        setUser(JSON.parse(savedUser));
        // Verify with server in background
        api.auth.getMe()
          .then((res) => {
            if (res.user) {
              setUser(res.user);
              localStorage.setItem('wardsignal_user', JSON.stringify(res.user));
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
  };

  const register = async (email: string, pass: string, name?: string) => {
    const data = await api.auth.register({ email, password: pass, name });
    setToken(data.token);
    setUser(data.user);
    localStorage.setItem('wardsignal_token', data.token);
    localStorage.setItem('wardsignal_user', JSON.stringify(data.user));
  };

  const updateUser = (data: Partial<User>) => {
    setUser((prev) => {
      if (!prev) return null;
      const updated = { ...prev, ...data };
      localStorage.setItem('wardsignal_user', JSON.stringify(updated));
      return updated;
    });
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('wardsignal_token');
    localStorage.removeItem('wardsignal_user');
  };

  return (
    <AuthContext.Provider value={{ user, token, isLoading, login, register, updateUser, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
};
