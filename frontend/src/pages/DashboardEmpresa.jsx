import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';
import { MetricRow, Metric } from '../components/Metric';
import { formatCurrency } from '../components/LedgerCell';
import { StatusBadge } from '../components/Badge';

export function DashboardEmpresa() {
  const [summary, setSummary] = useState(null);
  const [clients, setClients] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [error, setError] = useState(null);

  useEffect(() => {
    Promise.all([
      api.get('/dashboard/empresa'),
      api.get('/clients'),
      api.get('/expenses?context=empresa&limit=5'),
    ])
      .then(([summaryRes, clientsRes, expensesRes]) => {
        setSummary(summaryRes);
        setClients(clientsRes);
        setExpenses(expensesRes);
      })
      .catch((err) => setError(err.message));
  }, []);

  return (
    <div>
      <div className="app-topline">
        <div className="app-title">Visão geral · empresa</div>
        <Link className="btn" style={{ background: 'var(--indigo)', borderColor: 'var(--indigo)', color: '#fff' }} to="/empresa/clientes">
          + Novo cliente
        </Link>
      </div>

      {error && <p className="error-text">{error}</p>}

      {summary && (
        <MetricRow>
          <Metric label="MRR ativo" value={summary.mrr} color="var(--indigo)" />
          <Metric label="Recebido no mês" value={summary.recebido_no_mes} />
          <Metric label="Em aberto" value={summary.em_aberto} color="var(--gold)" />
        </MetricRow>
      )}

      <div className="panel">
        <h4>Clientes</h4>
        <table className="ledger">
          <tbody>
            {clients.map((c) => {
              const lastJob = c.client_jobs?.[c.client_jobs.length - 1];
              return (
                <tr key={c.id}>
                  <td><Link to={`/empresa/clientes/${c.id}`}>{c.name}</Link></td>
                  <td>{lastJob && <StatusBadge status={lastJob.status} />}</td>
                  <td style={{ fontFamily: 'var(--font-mono)', textAlign: 'right' }}>
                    {lastJob ? formatCurrency(lastJob.amount) : '—'}
                  </td>
                </tr>
              );
            })}
            {clients.length === 0 && <tr><td className="muted">Nenhum cliente cadastrado.</td></tr>}
          </tbody>
        </table>
      </div>

      <div className="panel">
        <h4>Gastos de infra</h4>
        <table className="ledger">
          <tbody>
            {expenses.map((e) => (
              <tr key={e.id}>
                <td>{e.description}</td>
                <td style={{ color: 'var(--ink-faint)' }}>{e.type === 'fixa' ? 'Fixa' : 'Variável'}</td>
                <td style={{ fontFamily: 'var(--font-mono)', textAlign: 'right' }}>{formatCurrency(e.amount)}</td>
              </tr>
            ))}
            {expenses.length === 0 && <tr><td className="muted">Nenhum gasto de infra lançado.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
