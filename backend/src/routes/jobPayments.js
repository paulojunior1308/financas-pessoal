import { Router } from 'express';
import { supabaseAdmin } from '../supabaseClient.js';

export const jobPaymentsRouter = Router();

// Marca uma parcela/mês como pago. Confere a posse via join no client_jobs.
jobPaymentsRouter.patch('/:id/pay', async (req, res) => {
  const { paid_at } = req.body;

  const { data: payment, error: findError } = await supabaseAdmin
    .from('job_payments')
    .select('*, client_jobs!inner(user_id)')
    .eq('id', req.params.id)
    .eq('client_jobs.user_id', req.userId)
    .single();
  if (findError || !payment) return res.status(404).json({ error: 'Payment not found' });

  const { data, error } = await supabaseAdmin
    .from('job_payments')
    .update({ status: 'pago', paid_at: paid_at ?? new Date().toISOString().slice(0, 10) })
    .eq('id', req.params.id)
    .select()
    .single();
  if (error) return res.status(400).json({ error: error.message });
  res.json(data);
});
