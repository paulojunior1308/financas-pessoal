import fs from 'fs';
import path from 'path';
import pg from 'pg';
import 'dotenv/config';

const root = path.resolve(import.meta.dirname, '../..');

async function applyPolicies() {
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL não definida em backend/.env');
  }

  const filePath = path.join(root, 'supabase/policies.sql');
  const sql = fs.readFileSync(filePath, 'utf8');

  const client = new pg.Client({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false },
  });

  try {
    await client.connect();
    console.log('Aplicando supabase/policies.sql (RLS)...');
    await client.query(sql);
    console.log('Políticas RLS aplicadas com sucesso.');
  } finally {
    await client.end().catch(() => {});
  }
}

applyPolicies().catch((err) => {
  console.error('Falha ao aplicar políticas:', err.message);
  process.exitCode = 1;
});
