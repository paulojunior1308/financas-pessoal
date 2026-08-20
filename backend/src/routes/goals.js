import { Router } from 'express';
import { supabaseAdmin } from '../supabaseClient.js';
import { buildBudgetCapacity, enrichGoal } from '../lib/goalsAnalysis.js';

export const goalsRouter = Router();

async function loadCapacity(userId, context) {
  const [{ data: incomes }, { data: expenses }, { data: categories }] = await Promise.all([
    supabaseAdmin.from('income').select('*').eq('user_id', userId).eq('context', context),
    supabaseAdmin.from('expenses').select('*').eq('user_id', userId).eq('context', context),
    supabaseAdmin.from('categories').select('id, name').eq('user_id', userId).eq('context', context),
  ]);
  return buildBudgetCapacity({ incomes: incomes ?? [], expenses: expenses ?? [], categories: categories ?? [] });
}

goalsRouter.get('/', async (req, res) => {
  const { context } = req.query;
  if (!context) return res.status(400).json({ error: 'context é obrigatório' });

  const { data: goals, error } = await supabaseAdmin
    .from('goals')
    .select('*')
    .eq('user_id', req.userId)
    .eq('context', context)
    .order('created_at', { ascending: false });

  if (error) return res.status(500).json({ error: error.message });

  const capacity = await loadCapacity(req.userId, context);
  const enriched = (goals ?? []).map((g) => enrichGoal(g, capacity));

  res.json({
    capacity,
    goals: enriched,
  });
});

goalsRouter.get('/:id', async (req, res) => {
  const { data: goal, error } = await supabaseAdmin
    .from('goals')
    .select('*')
    .eq('id', req.params.id)
    .eq('user_id', req.userId)
    .single();

  if (error || !goal) return res.status(404).json({ error: 'Meta não encontrada' });

  const { data: contributions } = await supabaseAdmin
    .from('goal_contributions')
    .select('*')
    .eq('goal_id', goal.id)
    .order('contributed_at', { ascending: false });

  const capacity = await loadCapacity(req.userId, goal.context);
  res.json({
    ...enrichGoal(goal, capacity),
    contributions: contributions ?? [],
  });
});

goalsRouter.post('/', async (req, res) => {
  const {
    context,
    name,
    target_amount,
    current_amount,
    deadline,
    target_months,
    monthly_contribution,
    notes,
  } = req.body;

  if (!context || !name || target_amount == null) {
    return res.status(400).json({ error: 'context, name e target_amount são obrigatórios' });
  }
  if (!deadline && !target_months) {
    return res.status(400).json({ error: 'Informe um prazo (deadline ou target_months)' });
  }

  const { data, error } = await supabaseAdmin
    .from('goals')
    .insert({
      user_id: req.userId,
      context,
      name,
      target_amount: Number(target_amount),
      current_amount: Number(current_amount ?? 0),
      deadline: deadline || null,
      target_months: target_months ? Number(target_months) : null,
      monthly_contribution: monthly_contribution != null ? Number(monthly_contribution) : null,
      notes: notes ?? null,
      status: 'ativa',
    })
    .select()
    .single();

  if (error) return res.status(400).json({ error: error.message });

  const capacity = await loadCapacity(req.userId, context);
  res.status(201).json(enrichGoal(data, capacity));
});

goalsRouter.patch('/:id', async (req, res) => {
  const {
    name,
    target_amount,
    current_amount,
    deadline,
    target_months,
    monthly_contribution,
    status,
    notes,
  } = req.body;

  const updates = {};
  if (name !== undefined) updates.name = name;
  if (target_amount !== undefined) updates.target_amount = Number(target_amount);
  if (current_amount !== undefined) updates.current_amount = Number(current_amount);
  if (deadline !== undefined) updates.deadline = deadline || null;
  if (target_months !== undefined) updates.target_months = target_months ? Number(target_months) : null;
  if (monthly_contribution !== undefined) {
    updates.monthly_contribution = monthly_contribution === null || monthly_contribution === ''
      ? null
      : Number(monthly_contribution);
  }
  if (status !== undefined) updates.status = status;
  if (notes !== undefined) updates.notes = notes;
  updates.updated_at = new Date().toISOString();

  if (Object.keys(updates).length <= 1) {
    return res.status(400).json({ error: 'Nenhum campo para atualizar' });
  }

  const { data, error } = await supabaseAdmin
    .from('goals')
    .update(updates)
    .eq('id', req.params.id)
    .eq('user_id', req.userId)
    .select()
    .single();

  if (error) return res.status(400).json({ error: error.message });
  if (!data) return res.status(404).json({ error: 'Meta não encontrada' });

  const capacity = await loadCapacity(req.userId, data.context);
  res.json(enrichGoal(data, capacity));
});

goalsRouter.post('/:id/contributions', async (req, res) => {
  const { amount, contributed_at, note } = req.body;
  if (amount == null || Number(amount) <= 0) {
    return res.status(400).json({ error: 'Informe um valor positivo' });
  }

  const { data: goal, error: goalError } = await supabaseAdmin
    .from('goals')
    .select('*')
    .eq('id', req.params.id)
    .eq('user_id', req.userId)
    .single();

  if (goalError || !goal) return res.status(404).json({ error: 'Meta não encontrada' });

  const { data: contribution, error: contribError } = await supabaseAdmin
    .from('goal_contributions')
    .insert({
      goal_id: goal.id,
      amount: Number(amount),
      contributed_at: contributed_at || new Date().toISOString().slice(0, 10),
      note: note ?? null,
    })
    .select()
    .single();

  if (contribError) return res.status(400).json({ error: contribError.message });

  const nextAmount = Math.round((Number(goal.current_amount) + Number(amount)) * 100) / 100;
  const nextStatus = nextAmount >= Number(goal.target_amount) ? 'concluida' : goal.status;

  const { data: updated, error: updateError } = await supabaseAdmin
    .from('goals')
    .update({
      current_amount: nextAmount,
      status: nextStatus,
      updated_at: new Date().toISOString(),
    })
    .eq('id', goal.id)
    .eq('user_id', req.userId)
    .select()
    .single();

  if (updateError) return res.status(400).json({ error: updateError.message });

  const capacity = await loadCapacity(req.userId, goal.context);
  res.status(201).json({
    contribution,
    goal: enrichGoal(updated, capacity),
  });
});

goalsRouter.delete('/:id', async (req, res) => {
  const { error } = await supabaseAdmin
    .from('goals')
    .delete()
    .eq('id', req.params.id)
    .eq('user_id', req.userId);
  if (error) return res.status(400).json({ error: error.message });
  res.status(204).end();
});
