import { execSync } from 'child_process';
import pg from 'pg';
import 'dotenv/config';

const MIGRATION_NAME = '20250819120000_init';
const REQUIRED_TABLES = [
  'income',
  'categories',
  'credit_cards',
  'expenses',
  'clients',
  'client_jobs',
  'job_payments',
];

async function tablesExist() {
  const client = new pg.Client({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false },
  });

  try {
    await client.connect();
    const { rows } = await client.query(
      `SELECT table_name FROM information_schema.tables
       WHERE table_schema = 'public' AND table_name = ANY($1::text[])`,
      [REQUIRED_TABLES],
    );
    return rows.length === REQUIRED_TABLES.length;
  } finally {
    await client.end().catch(() => {});
  }
}

try {
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL não definida em backend/.env');
  }

  const exists = await tablesExist();
  if (!exists) {
    console.log('Tabelas ainda não existem — rode npm run db:migrate em vez de db:baseline.');
    process.exitCode = 1;
  } else {
    console.log('Tabelas encontradas. Marcando migration inicial como aplicada...');
    execSync(`npx prisma migrate resolve --applied ${MIGRATION_NAME}`, { stdio: 'inherit' });
    console.log('Baseline concluído. Próximas alterações: npm run db:migrate:dev');
  }
} catch (err) {
  console.error('Falha no baseline:', err.message ?? err);
  process.exitCode = 1;
}
