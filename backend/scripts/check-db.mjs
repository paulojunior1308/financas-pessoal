import pg from 'pg';
import 'dotenv/config';

const client = new pg.Client({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

try {
  await client.connect();
  const { rows } = await client.query(
    "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY 1",
  );
  console.log('Tabelas:', rows.map((r) => r.table_name).join(', ') || '(nenhuma)');
} catch (err) {
  console.error('ERRO:', err.message);
  process.exitCode = 1;
} finally {
  await client.end().catch(() => {});
}
