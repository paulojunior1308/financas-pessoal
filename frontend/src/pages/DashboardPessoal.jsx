import { useEffect, useState } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
  PieChart, Pie, Cell, Legend,
} from 'recharts';
import { api } from '../lib/api';
import { MetricRow, Metric } from '../components/Metric';
import { formatCurrency } from '../components/LedgerCell';
import { NovoGastoModal } from '../components/NovoGastoModal';

const PIE_COLORS = ['#1B6E5C', '#B5462E', '#33408F', '#B6862C', '#4A554F', '#8A9089', '#5C8A7A', '#C47A5A'];

function BalancoTable({ columns, balanco }) {
  const rows = [
    { key: 'renda_15', label: 'Renda · dia 15', color: 'var(--teal)' },
    { key: 'despesas_15', label: 'Despesas · dia 15', color: 'var(--rust)' },
    { key: 'saldo_15', label: 'Saldo · dia 15', bold: true },
    { key: 'renda_30', label: 'Renda · dia 30', color: 'var(--teal)' },
    { key: 'despesas_30', label: 'Despesas · dia 30', color: 'var(--rust)' },
    { key: 'saldo_30', label: 'Saldo · dia 30', bold: true },
    { key: 'renda_total', label: 'Renda total', color: 'var(--teal)', bold: true },
    { key: 'despesas_total', label: 'Despesas total', color: 'var(--rust)', bold: true },
    { key: 'saldo_total', label: 'Saldo do mês', bold: true },
  ];

  const byMonth = Object.fromEntries(balanco.map((b) => [b.month, b]));

  return (
    <div className="matrix-wrap">
      <table className="matrix-table">
        <thead>
          <tr>
            <th className="matrix-sticky-col" />
            {columns.map((c) => (
              <th key={c.key}>{c.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key} className={row.bold ? 'matrix-row-total' : ''}>
              <td className="matrix-sticky-col">{row.label}</td>
              {columns.map((c) => {
                const val = byMonth[c.key]?.[row.key] ?? 0;
                const isSaldo = row.key.startsWith('saldo');
                const negative = isSaldo && val < 0;
                const positive = isSaldo && val > 0;
                return (
                  <td
                    key={c.key}
                    className={negative ? 'matrix-negative' : positive ? 'matrix-positive' : ''}
                    style={row.color && val ? { color: row.color } : undefined}
                  >
                    {val ? formatCurrency(val) : '—'}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CategoryPieChart({ data }) {
  if (!data?.length) {
    return <p className="muted">Sem gastos categorizados neste mês.</p>;
  }

  return (
    <ResponsiveContainer width="100%" height={280}>
      <PieChart>
        <Pie
          data={data}
          dataKey="value"
          nameKey="name"
          cx="50%"
          cy="50%"
          innerRadius="42%"
          outerRadius="72%"
          paddingAngle={2}
        >
          {data.map((entry, i) => (
            <Cell key={entry.name} fill={PIE_COLORS[i % PIE_COLORS.length]} />
          ))}
        </Pie>
        <Tooltip formatter={(v) => formatCurrency(v)} />
        <Legend layout="horizontal" verticalAlign="bottom" wrapperStyle={{ fontSize: 12 }} />
      </PieChart>
    </ResponsiveContainer>
  );
}

function BalancoCard({ label, renda, despesas, saldo }) {
  return (
    <div className="ledger-cell" style={{ borderLeftColor: saldo >= 0 ? 'var(--teal)' : 'var(--rust)' }}>
      <span className="lbl">{label}</span>
      <div style={{ fontFamily: 'var(--font-mono)', fontSize: 18, fontWeight: 500, marginTop: 4 }}>
        {formatCurrency(saldo)}
      </div>
      <span className="muted" style={{ fontSize: 11 }}>
        Renda {formatCurrency(renda)} − Despesas {formatCurrency(despesas)}
      </span>
    </div>
  );
}

export function DashboardPessoal() {
  const [summary, setSummary] = useState(null);
  const [history, setHistory] = useState([]);
  const [forecast, setForecast] = useState(null);
  const [planejamento, setPlanejamento] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [error, setError] = useState(null);

  async function load() {
    try {
      const [summaryRes, historyRes, forecastRes, planejamentoRes] = await Promise.all([
        api.get('/dashboard/pessoal'),
        api.get('/dashboard/pessoal/historico'),
        api.get('/forecast?context=pessoal&months=1'),
        api.get('/dashboard/pessoal/planejamento'),
      ]);
      setSummary(summaryRes);
      setHistory(historyRes);
      setForecast(forecastRes[0]);
      setPlanejamento(planejamentoRes);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => { load(); }, []);

  const chartData = forecast
    ? [...history, { month: `${forecast.month} (prev.)`, recebido: forecast.projected_income, gasto: forecast.projected_expense, isForecast: true }]
    : history;

  const mesAtual = planejamento?.balanco?.[0];

  return (
    <div className="page-content">
      <div className="app-topline">
        <div className="app-title">Visão geral · pessoal</div>
        <button type="button" className="btn accent" onClick={() => setShowModal(true)}>+ Novo gasto</button>
      </div>

      {error && <p className="error-text">{error}</p>}

      {summary && (
        <MetricRow>
          <Metric label="Recebido (mês)" value={summary.recebido} color="var(--teal)" />
          <Metric label="Gasto (mês)" value={summary.gasto} color="var(--rust)" />
          <Metric label="Saldo" value={summary.saldo} />
        </MetricRow>
      )}

      {mesAtual && (
        <div className="panel">
          <h4>Este mês — renda vs despesas</h4>
          <div className="card-grid">
            <BalancoCard label="Dia 15" renda={mesAtual.renda_15} despesas={mesAtual.despesas_15} saldo={mesAtual.saldo_15} />
            <BalancoCard label="Dia 30" renda={mesAtual.renda_30} despesas={mesAtual.despesas_30} saldo={mesAtual.saldo_30} />
            <BalancoCard label="Total do mês" renda={mesAtual.renda_total} despesas={mesAtual.despesas_total} saldo={mesAtual.saldo_total} />
          </div>
        </div>
      )}

      {planejamento && (
        <>
          <div className="panel">
            <h4>Previsão — renda vs despesas</h4>
            <p className="muted" style={{ marginBottom: 14 }}>
              Inclui todos os meses com parcelas ativas ({planejamento.columns.length} colunas).
              Deslize horizontalmente se necessário.
            </p>
            <BalancoTable columns={planejamento.columns} balanco={planejamento.balanco} />
          </div>

          <div className="panel">
            <h4>Maiores gastos por categoria · este mês</h4>
            <CategoryPieChart data={planejamento.gastos_por_categoria} />
          </div>

          <div className="panel">
            <h4>Cartões</h4>
            <div className="card-grid">
              {planejamento.cards.map((card) => (
                <div className="ledger-cell rust" key={card.id}>
                  <span className="lbl">{card.name} · vence dia {card.due_day}</span>
                  {formatCurrency(card.fatura_atual)}
                  <span className="muted" style={{ display: 'block', fontSize: 11, marginTop: 4 }}>
                    Pagamento dia {card.payment_bucket}
                  </span>
                </div>
              ))}
              {planejamento.cards.length === 0 && <p className="muted">Nenhum cartão cadastrado.</p>}
            </div>
          </div>

          {planejamento.parcelas_ativas.length > 0 && (
            <div className="panel">
              <h4>Parcelas em andamento</h4>
              <div className="table-scroll">
                <table className="ledger">
                  <tbody>
                    {planejamento.parcelas_ativas.map((p) => (
                      <tr key={`${p.description}-${p.installment_total}`}>
                        <td>{p.description}</td>
                        <td style={{ color: 'var(--ink-faint)' }}>{p.installment_current}/{p.installment_total}</td>
                        <td className="num-cell">{formatCurrency(p.amount)}/mês</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      <div className="panel">
        <h4>Comparativo mensal + previsão</h4>
        <ResponsiveContainer width="100%" height={240}>
          <BarChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" />
            <XAxis dataKey="month" tick={{ fontSize: 11, fontFamily: 'var(--font-mono)' }} stroke="var(--ink-faint)" />
            <YAxis tick={{ fontSize: 11, fontFamily: 'var(--font-mono)' }} stroke="var(--ink-faint)" width={48} />
            <Tooltip formatter={(v) => formatCurrency(v)} />
            <Bar dataKey="recebido" fill="var(--teal)" radius={[3, 3, 0, 0]} />
            <Bar dataKey="gasto" fill="var(--rust)" radius={[3, 3, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {showModal && (
        <NovoGastoModal onClose={() => setShowModal(false)} onCreated={load} />
      )}
    </div>
  );
}
