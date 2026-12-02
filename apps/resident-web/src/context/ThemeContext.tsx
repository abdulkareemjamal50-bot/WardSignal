import React, { createContext, useContext, useEffect, useState } from 'react';

interface ThemeContextType {
  isDark: boolean;
  toggleTheme: () => void;
  setDarkMode: (dark: boolean) => void;
}

const ThemeContext = createContext<ThemeContextType>({
  isDark: false,
  toggleTheme: () => {},
  setDarkMode: () => {}
});

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isDark, setIsDark] = useState<boolean>(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const saved = localStorage.getItem('fix9ja_theme');
      const prefersDark =
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-color-scheme: dark)').matches;
      const shouldBeDark = saved ? saved === 'dark' : prefersDark;
      setIsDark(shouldBeDark);
      document.documentElement.classList.toggle('dark', shouldBeDark);
      document.body.classList.toggle('dark', shouldBeDark);
    } catch {}
  }, []);

  const setDarkMode = (dark: boolean) => {
    setIsDark(dark);
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('fix9ja_theme', dark ? 'dark' : 'light');
      } catch {}
      document.documentElement.classList.toggle('dark', dark);
      document.body.classList.toggle('dark', dark);
    }
  };

  const toggleTheme = () => {
    setDarkMode(!isDark);
  };

  return (
    <ThemeContext.Provider value={{ isDark, toggleTheme, setDarkMode }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => useContext(ThemeContext);
