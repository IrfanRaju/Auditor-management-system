import { createContext, useContext, useEffect, useState } from 'react';

const Ctx = createContext(null);
export const useTheme = () => useContext(Ctx);

export function ThemeProvider({ children }) {
  const [mode, setMode] = useState(() => localStorage.getItem('theme') || 'auto');
  const [dark, setDark] = useState(false);

  useEffect(() => {
    const mq = matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const isDark = mode === 'dark' || (mode === 'auto' && mq.matches);
      document.documentElement.classList.toggle('dark', isDark);
      setDark(isDark);
    };
    apply();
    localStorage.setItem('theme', mode);
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [mode]);

  return <Ctx.Provider value={{ mode, setMode, dark }}>{children}</Ctx.Provider>;
}
