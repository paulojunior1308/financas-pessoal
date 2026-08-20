import { createContext, useContext, useEffect, useState } from 'react';
import { supabase, supabaseConfigError } from '../lib/supabaseClient';

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [session, setSession] = useState(supabaseConfigError ? null : undefined); // undefined = carregando
  const [context, setContext] = useState(() => localStorage.getItem('caixa_context') ?? 'pessoal');

  useEffect(() => {
    if (!supabase) return undefined;

    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-context', context);
    localStorage.setItem('caixa_context', context);
  }, [context]);

  const value = {
    session,
    user: session?.user ?? null,
    context,
    setContext,
    signOut: () => supabase?.auth.signOut(),
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp deve ser usado dentro de <AppProvider>');
  return ctx;
}
