import { Router } from 'express';
import { supabaseAdmin } from '../supabaseClient.js';
import { buildExpenseInstallments, isSameInstallmentSeries } from '../lib/installments.js';
import { buildExpenseGroups } from '../lib/expenseGrouping.js';

export const expensesRouter = Router();

function normalizePayDay(paymentMethod, payDay) {
  if (paymentMethod === 'cartao') return null;
  const day = Number(payDay);
  if (day !== 15 && day !== 30) {
    throw new Error('Informe quando será pago: dia 15 ou dia 30');
  }
  return day;
}

/** YYYY-MM ou YYYY-MM-DD → YYYY-MM-01 */
export function normalizeBillingMonth(value) {
  if (!value) return null;
  const raw = String(value).trim();
  if (!raw) return null;
  const key = raw.length >= 7 ? raw.slice(0, 7) : raw;
  if (!/^\d{4}-\d{2}$/.test(key)) {
    throw new Error('Mês da previsão inválido (use YYYY-MM)');
  }
  return `${key}-01`;
}

function installmentStartPaid(startInstallment) {
  return Math.max(0, Number(startInstallment) - 1);
}

expensesRouter.get('/grouped', async (req, res) => {
  const { context } = req.query;
  if (!context) return res.status(400).json({ error: 'context é obrigatório' });

  const [{ data: expenses, error: expError }, { data: cards, error: cardError }, { data: categories, error: catError }] = await Promise.all([
    supabaseAdmin
      .from('expenses')
      .select('*')
      .eq('user_id', req.userId)
      .eq('context', context)
      .order('expense_date', { ascending: false }),
    supabaseAdmin.from('credit_cards').select('*').eq('user_id', req.userId).eq('context', context),
    supabaseAdmin.from('categories').select('id, name').eq('user_id', req.userId).eq('context', context),
  ]);

  if (expError || cardError || catError) {
    return res.status(500).json({ error: (expError || cardError || catError).message });
  }

  const catById = new Map((categories ?? []).map((c) => [c.id, c.name]));
  const withCategories = (expenses ?? []).map((e) => ({
    ...e,
    category_name: e.category_id ? (catById.get(e.category_id) ?? null) : null,
  }));

  res.json(buildExpenseGroups(withCategories, cards));
});

expensesRouter.get('/', async (req, res) => {
  const { context, limit } = req.query;
  let query = supabaseAdmin
    .from('expenses')
    .select('*')
    .eq('user_id', req.userId)
    .order('expense_date', { ascending: false });
  if (context) query = query.eq('context', context);
  if (limit) query = query.limit(Number(limit));
  const { data, error } = await query;
  if (error) return res.status(500).json({ error: error.message });
  res.json(data);
});

expensesRouter.post('/', async (req, res) => {
  const {
    context,
    description,
    amount,
    expense_date,
    type,
    category_id,
    payment_method,
    credit_card_id,
    installment_total,
    installment_paid,
    start_installment,
    amount_mode,
    is_recurring,
    pay_day,
    billing_month,
  } = req.body;

  let resolvedPayDay;
  let resolvedBillingMonth;
  try {
    resolvedPayDay = normalizePayDay(payment_method, pay_day);
    resolvedBillingMonth = normalizeBillingMonth(billing_month);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }

  const total = Number(installment_total) || 1;
  const paid = installment_paid !== undefined
    ? Number(installment_paid)
    : installmentStartPaid(start_installment);

  if (total > 1 && type !== 'fixa') {
    if (paid >= total) {
      return res.status(400).json({ error: 'Todas as parcelas já foram pagas — nada a lançar.' });
    }

    let firstBillingMonth = resolvedBillingMonth;
    if (firstBillingMonth && paid > 0) {
      const d = new Date(`${firstBillingMonth}T12:00:00`);
      d.setMonth(d.getMonth() + paid);
      firstBillingMonth = d.toISOString().slice(0, 10);
    }

    const rows = buildExpenseInstallments({
      userId: req.userId,
      context,
      description,
      amount,
      amountMode: amount_mode === 'installment' ? 'installment' : 'total',
      firstExpenseDate: expense_date,
      firstBillingMonth,
      installmentTotal: total,
      installmentPaid: paid,
      categoryId: category_id,
      paymentMethod: payment_method,
      creditCardId: payment_method === 'cartao' ? credit_card_id : null,
      payDay: resolvedPayDay,
    });
    const { data, error } = await supabaseAdmin.from('expenses').insert(rows).select();
    if (error) return res.status(400).json({ error: error.message });
    return res.status(201).json(data);
  }

  const { data, error } = await supabaseAdmin
    .from('expenses')
    .insert({
      user_id: req.userId,
      context,
      description,
      amount,
      expense_date,
      billing_month: resolvedBillingMonth,
      type,
      category_id: category_id ?? null,
      payment_method,
      credit_card_id: payment_method === 'cartao' ? (credit_card_id ?? null) : null,
      pay_day: resolvedPayDay,
      installment_current: null,
      installment_total: null,
      is_recurring: !!is_recurring || type === 'fixa',
    })
    .select()
    .single();
  if (error) return res.status(400).json({ error: error.message });
  res.status(201).json(data);
});

expensesRouter.patch('/:id', async (req, res) => {
  const {
    description,
    amount,
    expense_date,
    type,
    category_id,
    payment_method,
    credit_card_id,
    is_recurring,
    pay_day,
    billing_month,
  } = req.body;

  const { data: current, error: fetchError } = await supabaseAdmin
    .from('expenses')
    .select('*')
    .eq('id', req.params.id)
    .eq('user_id', req.userId)
    .single();

  if (fetchError || !current) {
    return res.status(404).json({ error: 'Gasto não encontrado' });
  }

  const updates = {};
  if (description !== undefined) updates.description = description;
  if (amount !== undefined) updates.amount = amount;
  if (expense_date !== undefined) updates.expense_date = expense_date;
  if (type !== undefined) updates.type = type;
  if (category_id !== undefined) updates.category_id = category_id;
  if (payment_method !== undefined) updates.payment_method = payment_method;
  if (credit_card_id !== undefined) updates.credit_card_id = credit_card_id;
  if (is_recurring !== undefined) updates.is_recurring = !!is_recurring;
  if (type !== undefined) {
    updates.type = type;
    if (is_recurring === undefined) updates.is_recurring = type === 'fixa';
  }

  if (billing_month !== undefined) {
    try {
      updates.billing_month = billing_month === null || billing_month === ''
        ? null
        : normalizeBillingMonth(billing_month);
    } catch (err) {
      return res.status(400).json({ error: err.message });
    }
  }

  const method = updates.payment_method ?? current.payment_method;
  const paymentFieldsChanged =
    payment_method !== undefined || credit_card_id !== undefined || pay_day !== undefined;

  if (paymentFieldsChanged) {
    if (method === 'cartao') {
      updates.pay_day = null;
    } else {
      updates.credit_card_id = null;
      try {
        updates.pay_day = normalizePayDay(method, pay_day ?? current.pay_day ?? 30);
      } catch (err) {
        return res.status(400).json({ error: err.message });
      }
    }
  }

  if (!Object.keys(updates).length) {
    return res.status(400).json({ error: 'Nenhum campo para atualizar' });
  }

  const { data, error } = await supabaseAdmin
    .from('expenses')
    .update(updates)
    .eq('id', req.params.id)
    .eq('user_id', req.userId)
    .select()
    .single();
  if (error) return res.status(400).json({ error: error.message });
  res.json(data);
});

expensesRouter.delete('/:id', async (req, res) => {
  const { data: current, error: fetchError } = await supabaseAdmin
    .from('expenses')
    .select('*')
    .eq('id', req.params.id)
    .eq('user_id', req.userId)
    .single();

  if (fetchError || !current) {
    return res.status(404).json({ error: 'Gasto não encontrado' });
  }

  let ids = [current.id];

  if (current.installment_total && current.installment_current) {
    let query = supabaseAdmin
      .from('expenses')
      .select('id, description, context, payment_method, credit_card_id, pay_day, installment_total, installment_group_id')
      .eq('user_id', req.userId)
      .eq('context', current.context)
      .eq('installment_total', current.installment_total);

    if (current.installment_group_id) {
      query = query.eq('installment_group_id', current.installment_group_id);
      const { data: siblings, error: sibError } = await query;
      if (sibError) return res.status(500).json({ error: sibError.message });
      ids = (siblings ?? []).map((row) => row.id);
    } else {
      const { data: candidates, error: candError } = await query;
      if (candError) return res.status(500).json({ error: candError.message });
      ids = (candidates ?? [])
        .filter((row) => isSameInstallmentSeries(current, row))
        .map((row) => row.id);
    }
  }

  const { error } = await supabaseAdmin
    .from('expenses')
    .delete()
    .eq('user_id', req.userId)
    .in('id', ids);

  if (error) return res.status(400).json({ error: error.message });
  res.status(204).end();
});
