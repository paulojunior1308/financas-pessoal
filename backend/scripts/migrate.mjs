import { execSync } from 'child_process';
import 'dotenv/config';

try {
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL não definida em backend/.env');
  }

  console.log('Aplicando migrations Prisma...');
  try {
    execSync('npx prisma migrate deploy', { stdio: 'inherit' });
  } catch (err) {
    const output = String(err.stdout ?? err.stderr ?? err.message ?? err);
    if (output.includes('P3005')) {
      console.error(
        '\nO banco já tem tabelas (schema antigo ou deploy anterior).\n' +
          'Rode: npm run db:baseline\n' +
          'Depois: node scripts/apply-policies.mjs (se precisar reaplicar RLS)\n',
      );
    }
    throw err;
  }

  console.log('\nGerando Prisma Client...');
  execSync('npx prisma generate', { stdio: 'inherit' });

  console.log('\nAplicando políticas RLS...');
  execSync('node scripts/apply-policies.mjs', { stdio: 'inherit' });

  console.log('\nBanco pronto.');
} catch (err) {
  console.error('Falha na migração:', err.message ?? err);
  process.exitCode = 1;
}
