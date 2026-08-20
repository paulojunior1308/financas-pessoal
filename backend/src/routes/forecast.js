import { Router } from 'express';
import { supabaseAdmin } from '../supabaseClient.js';
import { buildForecast } from '../lib/forecast.js';

export const forecastRouter = Router();

// Projeção dos próximos 1-3 meses combinando gastos fixos recorrentes,
// parcelas futuras já assumidas e receita recorrente confirmada.
forecastRouter.get('/', async (req, res) => {
  const context = req.query.context ?? 'pessoal';
  const monthsAhead = Math.min(Math.max(Number(req.query.months ?? 1), 1), 3);

  const [{ data: expenses, error: expensesError }, { data: incomes, error: incomesError }] = await Promise.all([
    supabaseAdmin.from('expenses').select('*').eq('user_id', req.userId).eq('context', context),
    supabaseAdmin.from('income').select('*').eq('user_id', req.userId).eq('context', context),
  ]);
  if (expensesError || incomesError) {
    return res.status(500).json({ error: (expensesError || incomesError).message });
  }

  res.json(buildForecast(expenses, incomes, monthsAhead));
});
