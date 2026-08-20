import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { requireAuth } from './middleware/auth.js';
import { categoriesRouter } from './routes/categories.js';
import { creditCardsRouter } from './routes/creditCards.js';
import { expensesRouter } from './routes/expenses.js';
import { incomeRouter } from './routes/income.js';
import { clientsRouter } from './routes/clients.js';
import { clientJobsRouter } from './routes/clientJobs.js';
import { jobPaymentsRouter } from './routes/jobPayments.js';
import { dashboardRouter } from './routes/dashboard.js';
import { forecastRouter } from './routes/forecast.js';
import { goalsRouter } from './routes/goals.js';

const app = express();

const allowedOrigins = (process.env.FRONTEND_ORIGIN ?? 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      // Requests sem Origin (curl, health checks) passam.
      if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
      // Vite pode subir em 5174+ se 5173 estiver ocupada.
      if (process.env.NODE_ENV !== 'production' && /^http:\/\/localhost:\d+$/.test(origin)) {
        return callback(null, true);
      }
      return callback(new Error('Origin não permitida pelo CORS'));
    },
  }),
);
app.use(express.json());

app.get('/health', (req, res) => res.json({ ok: true }));

// Toda rota de negócio exige um usuário autenticado via Supabase Auth.
app.use('/api', requireAuth);
app.use('/api/categories', categoriesRouter);
app.use('/api/credit-cards', creditCardsRouter);
app.use('/api/expenses', expensesRouter);
app.use('/api/income', incomeRouter);
app.use('/api/clients', clientsRouter);
app.use('/api/client-jobs', clientJobsRouter);
app.use('/api/job-payments', jobPaymentsRouter);
app.use('/api/dashboard', dashboardRouter);
app.use('/api/forecast', forecastRouter);
app.use('/api/goals', goalsRouter);

const port = process.env.PORT ?? 4000;
const server = app.listen(port, () => console.log(`Caixa API rodando em http://localhost:${port}`));

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(
      `Porta ${port} já está em uso. Feche o outro processo (ex.: taskkill /PID <pid> /F) ou use PORT=4001 npm run dev`,
    );
    process.exit(1);
  }
  throw err;
});
