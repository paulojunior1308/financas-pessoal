import { Router } from 'express';
import { supabaseAdmin } from '../supabaseClient.js';

import { currentInvoiceCycle } from '../lib/cardBilling.js';

export const creditCardsRouter = Router();

creditCardsRouter.get('/', async (req, res) => {
  const { context } = req.query;
  let query = supabaseAdmin.from('credit_cards').select('*').eq('user_id', req.userId);
  if (context) query = query.eq('context', context);
  const { data, error } = await query.order('name');
  if (error) return res.status(500).json({ error: error.message });
  res.json(data);
});

creditCardsRouter.post('/', async (req, res) => {
  const { context, name, closing_day, due_day, limit_amount } = req.body;
  const { data, error } = await supabaseAdmin
    .from('credit_cards')
    .insert({ user_id: req.userId, context, name, closing_day, due_day, limit_amount })
    .select()
    .single();
  if (error) return res.status(400).json({ error: error.message });
  res.status(201).json(data);
});

creditCardsRouter.patch('/:id', async (req, res) => {
  const { name, closing_day, due_day, limit_amount } = req.body;
  const updates = {};
  if (name !== undefined) updates.name = name;
  if (closing_day !== undefined) updates.closing_day = closing_day;
  if (due_day !== undefined) updates.due_day = due_day;
  if (limit_amount !== undefined) updates.limit_amount = limit_amount;
  if (!Object.keys(updates).length) {
    return res.status(400).json({ error: 'Nenhum campo para atualizar' });
  }

  const { data, error } = await supabaseAdmin
    .from('credit_cards')
    .update(updates)
    .eq('id', req.params.id)
    .eq('user_id', req.userId)
    .select()
    .single();
  if (error) return res.status(400).json({ error: error.message });
  if (!data) return res.status(404).json({ error: 'Cartão não encontrado' });
  res.json(data);
});

// Fatura atual: soma dos gastos no ciclo de fechamento corrente do cartão.
creditCardsRouter.get('/:id/invoice', async (req, res) => {
  const { data: card, error: cardError } = await supabaseAdmin
    .from('credit_cards')
    .select('*')
    .eq('id', req.params.id)
    .eq('user_id', req.userId)
    .single();
  if (cardError || !card) return res.status(404).json({ error: 'Card not found' });

  const now = new Date();
  const { cycleStart, cycleEnd } = currentInvoiceCycle(now, card.closing_day);

  const { data: expenses, error } = await supabaseAdmin
    .from('expenses')
    .select('amount')
    .eq('credit_card_id', card.id)
    .eq('user_id', req.userId)
    .gte('expense_date', cycleStart)
    .lte('expense_date', cycleEnd);
  if (error) return res.status(500).json({ error: error.message });

  const total = expenses.reduce((sum, e) => sum + Number(e.amount), 0);
  res.json({
    card_id: card.id,
    cycle_start: cycleStart,
    cycle_end: cycleEnd,
    total: Math.round(total * 100) / 100,
  });
});

creditCardsRouter.delete('/:id', async (req, res) => {
  const { error } = await supabaseAdmin
    .from('credit_cards')
    .delete()
    .eq('id', req.params.id)
    .eq('user_id', req.userId);
  if (error) return res.status(400).json({ error: error.message });
  res.status(204).end();
});
