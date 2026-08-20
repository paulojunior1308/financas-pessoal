import { Router } from 'express';
import { supabaseAdmin } from '../supabaseClient.js';
import { buildIncomeGroups, buildReceivedAt, incomePayDay, monthKeysAhead } from '../lib/incomeGrouping.js';

export const incomeRouter = Router();

incomeRouter.get('/grouped', async (req, res) => {
  const { context } = req.query;
  if (!context) return res.status(400).json({ error: 'context é obrigatório' });

  const { data: incomes, error } = await supabaseAdmin
    .from('income')
    .select('*')
    .eq('user_id', req.userId)
    .eq('context', context)
    .order('received_at', { ascending: false });

  if (error) return res.status(500).json({ error: error.message });

  const monthKeys = monthKeysAhead(6);
  res.json(buildIncomeGroups(incomes, monthKeys));
});

incomeRouter.get('/', async (req, res) => {
  const { context, limit } = req.query;
  let query = supabaseAdmin
    .from('income')
    .select('*')
    .eq('user_id', req.userId)
    .order('received_at', { ascending: false });
  if (context) query = query.eq('context', context);
  if (limit) query = query.limit(Number(limit));
  const { data, error } = await query;
  if (error) return res.status(500).json({ error: error.message });
  res.json(data);
});

incomeRouter.post('/', async (req, res) => {
  const { context, description, amount, received_at, is_recurring, pay_day } = req.body;

  let date = received_at;
  if (is_recurring && pay_day) {
    const monthKey = received_at?.slice(0, 7) ?? monthKeysAhead(1)[0];
    date = buildReceivedAt(Number(pay_day), monthKey);
  } else if (pay_day && !received_at) {
    date = buildReceivedAt(Number(pay_day), monthKeysAhead(1)[0]);
  }

  const { data, error } = await supabaseAdmin
    .from('income')
    .insert({
      user_id: req.userId,
      context,
      description,
      amount,
      received_at: date,
      is_recurring: !!is_recurring,
    })
    .select()
    .single();
  if (error) return res.status(400).json({ error: error.message });
  res.status(201).json(data);
});

incomeRouter.patch('/:id', async (req, res) => {
  const { description, amount, received_at, is_recurring, pay_day } = req.body;
  const updates = {};
  if (description !== undefined) updates.description = description;
  if (amount !== undefined) updates.amount = amount;
  if (is_recurring !== undefined) updates.is_recurring = !!is_recurring;

  if (pay_day !== undefined) {
    const monthKey = received_at?.slice(0, 7) ?? monthKeysAhead(1)[0];
    updates.received_at = buildReceivedAt(Number(pay_day), monthKey);
  } else if (received_at !== undefined) {
    updates.received_at = received_at;
  }

  if (!Object.keys(updates).length) {
    return res.status(400).json({ error: 'Nenhum campo para atualizar' });
  }

  const { data, error } = await supabaseAdmin
    .from('income')
    .update(updates)
    .eq('id', req.params.id)
    .eq('user_id', req.userId)
    .select()
    .single();
  if (error) return res.status(400).json({ error: error.message });
  if (!data) return res.status(404).json({ error: 'Renda não encontrada' });
  res.json(data);
});

incomeRouter.delete('/:id', async (req, res) => {
  const { error } = await supabaseAdmin
    .from('income')
    .delete()
    .eq('id', req.params.id)
    .eq('user_id', req.userId);
  if (error) return res.status(400).json({ error: error.message });
  res.status(204).end();
});

// expõe helper para testes
export { incomePayDay };
