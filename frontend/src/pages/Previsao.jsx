import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { LedgerCell } from '../components/LedgerCell';
import { useApp } from '../context/AppContext';

export function Previsao() {
  const { context } = useApp();
  const [months, setMonths] = useState([]);
  const [error, setError] = useState(null);

  useEffect(() => {
    api.get(`/forecast?context=${context}&months=3`).then(setMonths).catch((e) => setError(e.message));
  }, [context]);

  return (
    <div>
      <div className="app-topline">
        <div className="app-title">Previsão · próximos 3 meses</div>
      </div>
      {error && <p className="error-text">{error}</p>}
      {months.map((m) => (
        <div className="panel" key={m.month}>
          <h4>{m.month}</h4>
          <div className="row-flex" style={{ marginBottom: 14 }}>
            <LedgerCell label="Receita projetada" value={m.projected_income} tone="teal" />
            <LedgerCell label="Gasto projetado" value={m.projected_expense} tone="rust" negative />
            <LedgerCell label="Saldo projetado" value={m.projected_balance} tone={m.projected_balance < 0 ? 'rust' : 'ink'} />
          </div>
          <p className="muted">
            Fixas recorrentes: {m.breakdown.fixed_recurring.toFixed(2)} · Parcelas assumidas: {m.breakdown.installments_due.toFixed(2)} · Média variáveis: {m.breakdown.variable_average.toFixed(2)}
          </p>
        </div>
      ))}
      {months.length === 0 && !error && <p className="muted">Sem dados suficientes para projetar ainda.</p>}
    </div>
  );
}
