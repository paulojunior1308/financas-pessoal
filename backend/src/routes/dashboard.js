import { Router } from 'express';
import { supabaseAdmin } from '../supabaseClient.js';
import { computeMRR } from '../lib/mrr.js';
import { buildMonthlyMatrix, computePlanningColumns, buildCategoryBreakdown, isFixedRecurring, sumFixedForMonth, resolveExpenseMonthKey } from '../lib/expenseGrouping.js';
import { cardPaymentBucket, currentInvoiceCycle } from '../lib/cardBilling.js';
import { buildIncomeMatrix, buildMonthBalance } from '../lib/incomeGrouping.js';

export const dashboardRouter = Router();

function monthRange(date = new Date()) {
  const start = new Date(date.getFullYear(), date.getMonth(), 1).toISOString().slice(0, 10);
  const end = new Date(date.getFullYear(), date.getMonth() + 1, 0).toISOString().slice(0, 10);
  return { start, end };
}

// Cards da Dashboard Pessoal: recebido, gasto, saldo do mês corrente.
dashboardRouter.get('/pessoal', async (req, res) => {
  const now = new Date();
  const currentKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

  const [{ data: income, error: incomeError }, { data: expenses, error: expensesError }, { data: cards, error: cardsError }] = await Promise.all([
    supabaseAdmin
      .from('income')
      .select('amount')
      .eq('user_id', req.userId)
      .eq('context', 'pessoal')
      .gte('received_at', new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10))
      .lte('received_at', new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().slice(0, 10)),
    supabaseAdmin
      .from('expenses')
      .select('*')
      .eq('user_id', req.userId)
      .eq('context', 'pessoal'),
    supabaseAdmin.from('credit_cards').select('*').eq('user_id', req.userId).eq('context', 'pessoal'),
  ]);
  if (incomeError || expensesError || cardsError) {
    return res.status(500).json({ error: (incomeError || expensesError || cardsError).message });
  }

  const cardById = new Map((cards ?? []).map((c) => [c.id, c]));
  const recebido = income.reduce((sum, i) => sum + Number(i.amount), 0);
  const variableGasto = expenses
    .filter((e) => !isFixedRecurring(e))
    .filter((e) => resolveExpenseMonthKey(e, cardById) === currentKey)
    .reduce((sum, e) => sum + Number(e.amount), 0);
  const fixedGasto = sumFixedForMonth(expenses, cards ?? []).total;
  const gasto = variableGasto + fixedGasto;

  res.json({
    recebido: Math.round(recebido * 100) / 100,
    gasto: Math.round(gasto * 100) / 100,
    saldo: Math.round((recebido - gasto) * 100) / 100,
  });
});

// Cards da Dashboard Empresa: MRR ativo, recebido no mês, em aberto.
dashboardRouter.get('/empresa', async (req, res) => {
  const { start, end } = monthRange();

  const [{ data: jobs, error: jobsError }, { data: payments, error: paymentsError }] = await Promise.all([
    supabaseAdmin.from('client_jobs').select('*').eq('user_id', req.userId),
    supabaseAdmin
      .from('job_payments')
      .select('*, client_jobs!inner(user_id)')
      .eq('client_jobs.user_id', req.userId),
  ]);
  if (jobsError || paymentsError) {
    return res.status(500).json({ error: (jobsError || paymentsError).message });
  }

  const mrr = computeMRR(jobs);
  const recebidoNoMes = payments
    .filter((p) => p.status === 'pago' && p.paid_at >= start && p.paid_at <= end)
    .reduce((sum, p) => sum + Number(p.amount), 0);
  const emAberto = payments
    .filter((p) => p.status === 'pendente' || p.status === 'parcial')
    .reduce((sum, p) => sum + Number(p.amount), 0);

  res.json({
    mrr: Math.round(mrr * 100) / 100,
    recebido_no_mes: Math.round(recebidoNoMes * 100) / 100,
    em_aberto: Math.round(emAberto * 100) / 100,
  });
});

// Comparativo dos últimos 6 meses (recebido/gasto) para o gráfico do dashboard pessoal.
dashboardRouter.get('/pessoal/historico', async (req, res) => {
  const now = new Date();
  const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1).toISOString().slice(0, 10);

  const [{ data: income, error: incomeError }, { data: expenses, error: expensesError }, { data: cards, error: cardsError }] = await Promise.all([
    supabaseAdmin
      .from('income')
      .select('amount, received_at')
      .eq('user_id', req.userId)
      .eq('context', 'pessoal')
      .gte('received_at', sixMonthsAgo),
    supabaseAdmin
      .from('expenses')
      .select('*')
      .eq('user_id', req.userId)
      .eq('context', 'pessoal'),
    supabaseAdmin.from('credit_cards').select('*').eq('user_id', req.userId).eq('context', 'pessoal'),
  ]);
  if (incomeError || expensesError || cardsError) {
    return res.status(500).json({ error: (incomeError || expensesError || cardsError).message });
  }

  const cardById = new Map((cards ?? []).map((c) => [c.id, c]));
  const fixedMonthly = sumFixedForMonth(expenses, cards ?? []).total;

  const months = {};
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    months[key] = { month: key, recebido: 0, gasto: fixedMonthly };
  }
  for (const i of income) {
    const key = i.received_at.slice(0, 7);
    if (months[key]) months[key].recebido += Number(i.amount);
  }
  for (const e of expenses) {
    if (isFixedRecurring(e)) continue;
    const key = resolveExpenseMonthKey(e, cardById);
    if (months[key]) months[key].gasto += Number(e.amount);
  }

  for (const key of Object.keys(months)) {
    months[key].gasto = Math.round(months[key].gasto * 100) / 100;
  }

  res.json(Object.values(months));
});

// Visão geral estilo planilha: matriz mensal (dia 15 / 30), cartões e totais.
dashboardRouter.get('/pessoal/planejamento', async (req, res) => {
  const now = new Date();
  const currentKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

  const [
    { data: allExpenses, error: expError },
    { data: cards, error: cardError },
    { data: income, error: incomeError },
    { data: categories, error: catError },
  ] = await Promise.all([
    supabaseAdmin
      .from('expenses')
      .select('*')
      .eq('user_id', req.userId)
      .eq('context', 'pessoal'),
    supabaseAdmin.from('credit_cards').select('*').eq('user_id', req.userId).eq('context', 'pessoal'),
    supabaseAdmin.from('income').select('*').eq('user_id', req.userId).eq('context', 'pessoal'),
    supabaseAdmin.from('categories').select('*').eq('user_id', req.userId).eq('context', 'pessoal'),
  ]);

  if (expError || cardError || incomeError || catError) {
    return res.status(500).json({ error: (expError || cardError || incomeError || catError).message });
  }

  const columns = computePlanningColumns(allExpenses ?? [], cards ?? [], 6, 24);

  const { matrix: expenseMatrix } = buildMonthlyMatrix(allExpenses ?? [], cards, columns);
  const incomeMatrix = buildIncomeMatrix(income, columns);
  const balanco = buildMonthBalance(columns, incomeMatrix, expenseMatrix);
  const gastos_por_categoria = buildCategoryBreakdown(allExpenses ?? [], categories ?? [], currentKey, cards);

  const cardSummaries = await Promise.all(
    cards.map(async (card) => {
      const { cycleStart, cycleEnd } = currentInvoiceCycle(new Date(), card.closing_day);

      const { data: cardExpenses } = await supabaseAdmin
        .from('expenses')
        .select('amount')
        .eq('credit_card_id', card.id)
        .eq('user_id', req.userId)
        .gte('expense_date', cycleStart)
        .lte('expense_date', cycleEnd);

      const faturaAtual = (cardExpenses ?? []).reduce((s, e) => s + Number(e.amount), 0);
      return {
        id: card.id,
        name: card.name,
        due_day: card.due_day,
        closing_day: card.closing_day,
        fatura_atual: Math.round(faturaAtual * 100) / 100,
        payment_bucket: cardPaymentBucket(card.due_day),
      };
    }),
  );

  const parcelasAtivas = (allExpenses ?? [])
    .filter((e) => e.installment_total && e.installment_current && e.installment_current < e.installment_total)
    .reduce((acc, e) => {
      const base = e.description.replace(/\s*\(\d+\/\d+\)$/, '');
      const key = `${base}-${e.installment_total}`;
      if (!acc[key]) {
        acc[key] = {
          description: base,
          installment_current: e.installment_current,
          installment_total: e.installment_total,
          amount: Number(e.amount),
        };
      }
      return acc;
    }, {});

  res.json({
    columns,
    matrix: expenseMatrix,
    income_matrix: incomeMatrix,
    balanco,
    gastos_por_categoria,
    cards: cardSummaries.sort((a, b) => a.name.localeCompare(b.name)),
    parcelas_ativas: Object.values(parcelasAtivas),
  });
});
