import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabaseConfigError = (() => {
  if (!supabaseUrl || !supabaseAnonKey) {
    return 'VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY são obrigatórios (veja frontend/.env.example).';
  }
  if (supabaseUrl.startsWith('postgresql://') || supabaseUrl.startsWith('postgres://')) {
    return 'VITE_SUPABASE_URL está com a connection string do Postgres. Use a URL da API (https://xxx.supabase.co).';
  }
  if (supabaseAnonKey.startsWith('your-') || supabaseAnonKey.startsWith('sua-')) {
    return 'VITE_SUPABASE_ANON_KEY ainda é placeholder. Copie a anon key em Supabase → Project Settings → API.';
  }
  return null;
})();

export const supabase = supabaseConfigError
  ? null
  : createClient(supabaseUrl, supabaseAnonKey);
