import fs from 'fs';
import path from 'path';
import pg from 'pg';
import 'dotenv/config';
import { assertBackendEnv } from '../src/lib/env.js';

const root = path.resolve(import.meta.dirname, '../..');

function loadEnvFile(relativePath) {
  const filePath = path.join(root, relativePath);
  if (!fs.existsSync(filePath)) return {};
  return Object.fromEntries(
    fs
      .readFileSync(filePath, 'utf8')
      .split('\n')
      .filter((line) => line && !line.startsWith('#') && line.includes('='))
      .map((line) => {
        const idx = line.indexOf('=');
        return [line.slice(0, idx).trim(), line.slice(idx + 1).trim()];
      }),
  );
}

const backendEnv = loadEnvFile('backend/.env');
const frontendEnv = loadEnvFile('frontend/.env');

console.log('=== Caixa — verificação de setup ===\n');

let ok = true;

function report(label, success, detail) {
  console.log(`${success ? '✓' : '✗'} ${label}${detail ? `: ${detail}` : ''}`);
  if (!success) ok = false;
}

report('backend/.env existe', fs.existsSync(path.join(root, 'backend/.env')));
report('frontend/.env existe', fs.existsSync(path.join(root, 'frontend/.env')));

try {
  assertBackendEnv();
  report('Variáveis do backend', true);
} catch (err) {
  report('Variáveis do backend', false, err.message);
}

const anonKey = frontendEnv.VITE_SUPABASE_ANON_KEY ?? process.env.VITE_SUPABASE_ANON_KEY;
const frontendUrl = frontendEnv.VITE_SUPABASE_URL ?? process.env.VITE_SUPABASE_URL;

if (!frontendUrl || frontendUrl.startsWith('postgresql://')) {
  report('VITE_SUPABASE_URL', false, 'use https://xxx.supabase.co');
  ok = false;
} else {
  report('VITE_SUPABASE_URL', true, frontendUrl);
}

if (!anonKey || anonKey.startsWith('your-') || anonKey.startsWith('sua-')) {
  report('VITE_SUPABASE_ANON_KEY', false, 'ainda é placeholder');
  ok = false;
} else {
  report('VITE_SUPABASE_ANON_KEY', true, 'configurada');
}

const databaseUrl = backendEnv.DATABASE_URL ?? process.env.DATABASE_URL;
if (!databaseUrl) {
  report('DATABASE_URL', false, 'opcional, mas necessária para db:migrate');
} else {
  const client = new pg.Client({ connectionString: databaseUrl, ssl: { rejectUnauthorized: false } });
  try {
    await client.connect();
    const { rows } = await client.query(
      "SELECT count(*)::int AS n FROM information_schema.tables WHERE table_schema = 'public'",
    );
    report('Conexão Postgres', true);
    report('Tabelas no schema public', rows[0].n >= 7, `${rows[0].n} tabela(s)`);
    if (rows[0].n < 7) {
      console.log('  → Rode: npm run db:migrate (dentro de backend/) — Prisma + RLS');
    }
  } catch (err) {
    report('Conexão Postgres', false, err.message);
  } finally {
    await client.end().catch(() => {});
  }
}

console.log('');
if (ok) {
  console.log('Tudo pronto. Inicie com:');
  console.log('  cd backend && npm run dev');
  console.log('  cd frontend && npm run dev');
} else {
  console.log('Pendências:');
  console.log('  1. Supabase → Project Settings → API');
  console.log('  2. Copie anon key → frontend/.env (VITE_SUPABASE_ANON_KEY)');
  console.log('  3. Copie service_role key → backend/.env (SUPABASE_SERVICE_ROLE_KEY)');
  console.log('  4. DATABASE_URL = Session pooler URI em backend/.env');
  console.log('  5. Banco novo: npm run db:migrate | banco já existente: npm run db:baseline');
  process.exitCode = 1;
}
