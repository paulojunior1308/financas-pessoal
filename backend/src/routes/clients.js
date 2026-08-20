import { Router } from 'express';
import { supabaseAdmin } from '../supabaseClient.js';

export const clientsRouter = Router();

clientsRouter.get('/', async (req, res) => {
  const { data, error } = await supabaseAdmin
    .from('clients')
    .select('*, client_jobs(*)')
    .eq('user_id', req.userId)
    .order('name');
  if (error) return res.status(500).json({ error: error.message });
  res.json(data);
});

clientsRouter.get('/:id', async (req, res) => {
  const { data, error } = await supabaseAdmin
    .from('clients')
    .select('*, client_jobs(*, job_payments(*))')
    .eq('id', req.params.id)
    .eq('user_id', req.userId)
    .single();
  if (error) return res.status(404).json({ error: error.message });
  res.json(data);
});

clientsRouter.post('/', async (req, res) => {
  const { name, contact, started_at } = req.body;
  const { data, error } = await supabaseAdmin
    .from('clients')
    .insert({ user_id: req.userId, name, contact, started_at })
    .select()
    .single();
  if (error) return res.status(400).json({ error: error.message });
  res.status(201).json(data);
});

clientsRouter.delete('/:id', async (req, res) => {
  const { error } = await supabaseAdmin
    .from('clients')
    .delete()
    .eq('id', req.params.id)
    .eq('user_id', req.userId);
  if (error) return res.status(400).json({ error: error.message });
  res.status(204).end();
});
