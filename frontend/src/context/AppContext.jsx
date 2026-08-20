import { createContext, useContext, useEffect, useState } from 'react';

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [context, setContext] = useState(() => localStorage.getItem('caixa_context') ?? 'pessoal');

  useEffect(() => {
    document.documentElement.setAttribute('data-context', context);
    localStorage.setItem('caixa_context', context);
  }, [context]);

  const value = {
    context,
    setContext,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp deve ser usado dentro de <AppProvider>');
  return ctx;
}
