function isPlaceholder(value) {
  return !value || value.startsWith('your-') || value.startsWith('sua-') || value === 'SEU-PROJECT-REF';
}

function validateSupabaseUrl(url, name) {
  if (!url) throw new Error(`${name} não está definida (veja .env.example).`);
  if (url.startsWith('postgresql://') || url.startsWith('postgres://')) {
    throw new Error(
      `${name} está com a connection string do Postgres. Use a URL da API do Supabase (https://xxx.supabase.co) em Project Settings → API.`,
    );
  }
  if (!/^https?:\/\//i.test(url)) {
    throw new Error(`${name} deve ser uma URL HTTP/HTTPS válida (ex.: https://xxx.supabase.co).`);
  }
}

export function assertBackendEnv() {
  validateSupabaseUrl(process.env.SUPABASE_URL, 'SUPABASE_URL');

  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (isPlaceholder(serviceKey)) {
    throw new Error(
      'SUPABASE_SERVICE_ROLE_KEY ainda é placeholder. Copie a service_role key em Supabase → Project Settings → API.',
    );
  }
}
