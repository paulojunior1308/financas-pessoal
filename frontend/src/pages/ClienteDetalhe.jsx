import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { api } from '../lib/api';
import { formatCurrency } from '../components/LedgerCell';
import { StatusBadge } from '../components/Badge';
import { MetricRow, Metric } from '../components/Metric';

const JOB_TYPES = [
  { value: 'projeto', label: 'Projeto' },
  { value: 'hora_avulsa', label: 'Hora avulsa' },
  { value: 'recorrente', label: 'Recorrente' },
];
const JOB_STATUSES = ['pago', 'parcial', 'pendente', 'ativo'];

export function ClienteDetalhe() {
  const { id } = useParams();
  const [client, setClient] = useState(null);
  const [error, setError] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [type, setType] = useState('projeto');
  const [amount, setAmount] = useState('');
  const [status, setStatus] = useState('ativo');
  const [installmentTotal, setInstallmentTotal] = useState(1);

  async function load() {
    try {
      setClient(await api.get(`/clients/${id}`));
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => { load(); }, [id]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    try {
      await api.post('/client-jobs', {
        client_id: id,
        title,
        type,
        amount: Number(amount),
        status,
        installment_total: type === 'projeto' ? Number(installmentTotal) : undefined,
      });
      setTitle(''); setAmount(''); setShowForm(false);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  if (!client) return error ? <p className="error-text">{error}</p> : null;

  const totalRecebido = (client.client_jobs ?? [])
    .flatMap((j) => j.job_payments ?? [])
    .filter((p) => p.status === 'pago')
    .reduce((sum, p) => sum + Number(p.amount), 0);
  const contratosAtivos = (client.client_jobs ?? []).filter((j) => j.status === 'ativo').length;
  const pendencias = (client.client_jobs ?? [])
    .flatMap((j) => j.job_payments ?? [])
    .filter((p) => p.status === 'pendente' || p.status === 'parcial')
    .reduce((sum, p) => sum + Number(p.amount), 0);

  return (
    <div>
      <p className="muted"><Link to="/empresa/clientes">← Clientes</Link></p>
      <div className="app-topline">
        <div className="app-title">{client.name}</div>
        <button className="btn" style={{ background: 'var(--indigo)', borderColor: 'var(--indigo)', color: '#fff' }} onClick={() => setShowForm((s) => !s)}>
          + Novo trabalho
        </button>
      </div>

      <MetricRow>
        <Metric label="Total recebido" value={totalRecebido} color="var(--indigo)" />
        <Metric label="Contratos ativos" value={contratosAtivos} />
        <Metric label="Pendências" value={pendencias} color="var(--gold)" />
      </MetricRow>

      {showForm && (
        <div className="panel">
          <form onSubmit={handleSubmit}>
            <div className="field">
              <label>Título</label>
              <input value={title} onChange={(e) => setTitle(e.target.value)} required />
            </div>
            <div className="row-flex">
              <div className="field">
                <label>Tipo</label>
                <select value={type} onChange={(e) => setType(e.target.value)}>
                  {JOB_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                </select>
              </div>
              <div className="field">
                <label>Valor {type === 'recorrente' ? '(mensal)' : ''}</label>
                <input type="number" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} required />
              </div>
            </div>
            {type === 'projeto' && (
              <div className="field">
                <label>Parcelas</label>
                <input type="number" min="1" value={installmentTotal} onChange={(e) => setInstallmentTotal(e.target.value)} />
              </div>
            )}
            <div className="field">
              <label>Status</label>
              <select value={status} onChange={(e) => setStatus(e.target.value)}>
                {JOB_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            {error && <p className="error-text">{error}</p>}
            <button className="btn" type="submit">Salvar trabalho</button>
          </form>
        </div>
      )}

      <div className="panel">
        <h4>Trabalhos</h4>
        <table className="ledger">
          <tbody>
            {(client.client_jobs ?? []).map((job) => (
              <tr key={job.id}>
                <td>{job.title}</td>
                <td className="muted">{job.type}</td>
                <td><StatusBadge status={job.status} /></td>
                <td style={{ fontFamily: 'var(--font-mono)', textAlign: 'right' }}>{formatCurrency(job.amount)}</td>
              </tr>
            ))}
            {(client.client_jobs ?? []).length === 0 && <tr><td className="muted">Nenhum trabalho cadastrado.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
