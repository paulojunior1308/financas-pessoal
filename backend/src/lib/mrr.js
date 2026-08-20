// MRR = soma dos client_jobs recorrentes com status ativo (contexto empresa).
export function computeMRR(clientJobs) {
  return clientJobs
    .filter((job) => job.type === 'recorrente' && job.status === 'ativo')
    .reduce((sum, job) => sum + Number(job.amount), 0);
}
