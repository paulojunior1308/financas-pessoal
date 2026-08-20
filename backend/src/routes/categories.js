import { Router } from 'express';
import { supabaseAdmin } from '../supabaseClient.js';

export const categoriesRouter = Router();

categoriesRouter.get('/', async (req, res) => {
  const { context } = req.query;
  let query = supabaseAdmin.from('categories').select('*').eq('user_id', req.userId);
  if (context) query = query.eq('context', context);
  const { data, error } = await query.order('name');
  if (error) return res.status(500).json({ error: error.message });
  res.json(data);
});

categoriesRouter.post('/', async (req, res) => {
  const { context, name, icon } = req.body;
  const { data, error } = await supabaseAdmin
    .from('categories')
    .insert({ user_id: req.userId, context, name, icon })
    .select()
    .single();
  if (error) return res.status(400).json({ error: error.message });
  res.status(201).json(data);
});

categoriesRouter.patch('/:id', async (req, res) => {
  const { name, icon } = req.body;
  const updates = {};
  if (name !== undefined) updates.name = name;
  if (icon !== undefined) updates.icon = icon;
  if (!Object.keys(updates).length) {
    return res.status(400).json({ error: 'Nenhum campo para atualizar' });
  }

  const { data, error } = await supabaseAdmin
    .from('categories')
    .update(updates)
    .eq('id', req.params.id)
    .eq('user_id', req.userId)
    .select()
    .single();
  if (error) return res.status(400).json({ error: error.message });
  if (!data) return res.status(404).json({ error: 'Categoria não encontrada' });
  res.json(data);
});

categoriesRouter.delete('/:id', async (req, res) => {
  const { error } = await supabaseAdmin
    .from('categories')
    .delete()
    .eq('id', req.params.id)
    .eq('user_id', req.userId);
  if (error) return res.status(400).json({ error: error.message });
  res.status(204).end();
});
