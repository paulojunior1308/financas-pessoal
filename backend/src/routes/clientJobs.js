import { Router } from 'express';
import { supabaseAdmin } from '../supabaseClient.js';
import { buildJobPayments } from '../lib/installments.js';

export const clientJobsRouter = Router();

// Cria um trabalho e já gera o cronograma de recebimentos em job_payments
// (parcelas de um projeto, ou os próximos meses de um contrato recorrente).
clientJobsRouter.post('/', async (req, res) => {
  const { client_id, title, type, amount, status, installment_total, started_at } = req.body;

  const { data: job, error: jobError } = await supabaseAdmin
    .from('client_jobs')
    .insert({
      user_id: req.userId,
      client_id,
      title,
      type,
      amount,
      status,
      installment_current: type === 'projeto' ? 1 : null,
      installment_total: type === 'projeto' ? installment_total ?? 1 : null,
      started_at: started_at ?? new Date().toISOString().slice(0, 10),
    })
    .select()
    .single();
  if (jobError) return res.status(400).json({ error: jobError.message });

  const payments = buildJobPayments({
    jobId: job.id,
    jobType: type,
    amount,
    installmentTotal: installment_total,
    startedAt: job.started_at,
    monthsAhead: type === 'recorrente' ? 3 : undefined,
  });
  const { error: paymentsError } = await supabaseAdmin.from('job_payments').insert(payments);
  if (paymentsError) return res.status(400).json({ error: paymentsError.message });

  res.status(201).json(job);
});

clientJobsRouter.patch('/:id/status', async (req, res) => {
  const { status } = req.body;
  const { data, error } = await supabaseAdmin
    .from('client_jobs')
    .update({ status })
    .eq('id', req.params.id)
    .eq('user_id', req.userId)
    .select()
    .single();
  if (error) return res.status(400).json({ error: error.message });
  res.json(data);
});

clientJobsRouter.delete('/:id', async (req, res) => {
  const { error } = await supabaseAdmin
    .from('client_jobs')
    .delete()
    .eq('id', req.params.id)
    .eq('user_id', req.userId);
  if (error) return res.status(400).json({ error: error.message });
  res.status(204).end();
});
