import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { formatCurrency } from '../components/LedgerCell';
import { MetaModal, ContributeModal } from '../components/MetaModal';
import { useApp } from '../context/AppContext';

function statusBadge(goal) {
  const map = {
    cabe: { className: 'badge teal', label: 'cabe no orçamento' },
    apertada: { className: 'badge gold', label: 'apertada — corte ajuda' },
    estoura: { className: 'badge rust', label: 'estoura o orçamento' },
    concluída: { className: 'badge teal', label: 'concluída' },
    pausada: { className: 'badge', label: 'pausada' },
  };
  const info = map[goal.status_label] ?? { className: 'badge', label: goal.status_label };
  return <span className={info.className}>{info.label}</span>;
}

function CutPlanTable({ plan, title }) {
  if (!plan?.suggestions?.length) return null;

  return (
    <div style={{ marginTop: 16 }}>
      <h4 style={{ margin: '0 0 8px', fontSize: 14 }}>{title}</h4>
      <p className="muted" style={{ marginBottom: 12, fontSize: 13 }}>
        {plan.gap_needed > 0
          ? `Precisa liberar ${formatCurrency(plan.gap_needed)}/mês. Plano soma ${formatCurrency(plan.cut_total)}`
          : `Ajustes opcionais: ${formatCurrency(plan.cut_total)}/mês`}
        {plan.closes_gap ? ' — suficiente para fechar o buraco.' : plan.remaining_gap > 0 ? ` — ainda faltam ${formatCurrency(plan.remaining_gap)}.` : '.'}
      </p>
      <table className="ledger">
        <thead>
          <tr>
            <th>Onde</th>
            <th style={{ textAlign: 'right' }}>Média</th>
            <th style={{ textAlign: 'right' }}>Cortar</th>
            <th>Por quê</th>
          </tr>
        </thead>
        <tbody>
          {plan.suggestions.map((c) => (
            <tr key={c.category}>
              <td>
                {c.category}
                <div style={{ marginTop: 4 }}>
                  <span className={`badge ${c.kind === 'flexível' ? 'teal' : c.kind === 'essencial' ? 'gold' : ''}`}>
                    {c.kind}
                  </span>
                  {' '}
                  <span className={`badge ${c.impact === 'alto' ? 'rust' : c.impact === 'médio' ? 'gold' : ''}`}>
                    {c.cut_pct}% · {c.impact}
                  </span>
                </div>
              </td>
              <td className="num-cell">{formatCurrency(c.monthly_average)}</td>
              <td className="num-cell">{formatCurrency(c.suggested_cut)}</td>
              <td style={{ color: 'var(--ink-faint)', fontSize: 13, maxWidth: 320 }}>{c.reason}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {plan.alternatives?.length > 0 && (
        <div style={{ marginTop: 14 }}>
          <p className="muted" style={{ marginBottom: 8, fontSize: 13 }}>Outros caminhos</p>
          <ul className="muted" style={{ margin: 0, paddingLeft: 18, fontSize: 13, lineHeight: 1.55 }}>
            {plan.alternatives.map((a) => (
              <li key={a.type}><strong style={{ color: 'var(--ink)' }}>{a.label}.</strong> {a.detail}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function GoalCard({ goal, onEdit, onContribute, onDelete }) {
  const pct = Math.min(100, Number(goal.progress_pct) || 0);
  const plan = goal.cut_plan;

  return (
    <div className="panel goal-card">
      <div className="app-topline" style={{ marginBottom: 12 }}>
        <div>
          <h4 style={{ margin: 0 }}>{goal.name}</h4>
          <div style={{ marginTop: 6 }}>{statusBadge(goal)}</div>
        </div>
        <div className="row-actions">
          <button type="button" className="btn secondary" onClick={() => onContribute(goal)}>Guardar</button>
          <button type="button" className="btn secondary" onClick={() => onEdit(goal)}>Editar</button>
          <button type="button" className="btn secondary" onClick={() => onDelete(goal)}>Excluir</button>
        </div>
      </div>

      <div className="goal-progress-track" aria-hidden>
        <div className="goal-progress-fill" style={{ width: `${pct}%` }} />
      </div>
      <p className="muted" style={{ marginTop: 8, marginBottom: 16, fontSize: 13 }}>
        {formatCurrency(goal.current_amount)} de {formatCurrency(goal.target_amount)} · {pct}% · faltam {formatCurrency(goal.remaining)}
      </p>

      <div className="metrics-row goal-metrics">
        <div className="ledger-cell">
          <span className="lbl">Guardar / mês</span>
          {formatCurrency(goal.planned_monthly)}
        </div>
        <div className="ledger-cell">
          <span className="lbl">Sugerido</span>
          {formatCurrency(goal.suggested_monthly)}
        </div>
        <div className="ledger-cell">
          <span className="lbl">Meses restantes</span>
          {goal.months_left}
        </div>
        <div className={`ledger-cell ${goal.fits ? 'teal' : 'rust'}`}>
          <span className="lbl">{goal.fits ? 'Margem' : 'Falta no caixa'}</span>
          {formatCurrency(goal.fits ? Math.max(0, goal.capacity.surplus - goal.planned_monthly) : goal.gap)}
        </div>
      </div>

      {goal.fits ? (
        <p className="muted" style={{ marginTop: 14, fontSize: 13 }}>
          A sobra atual cobre o valor mensal. Se quiser acelerar, use a margem de {formatCurrency(Math.max(0, goal.capacity.surplus - goal.planned_monthly))}.
        </p>
      ) : (
        <CutPlanTable
          plan={plan}
          title={plan?.closes_gap ? 'Plano para caber no orçamento' : 'Plano parcial + alternativas'}
        />
      )}
    </div>
  );
}

export function Metas() {
  const { context } = useApp();
  const [capacity, setCapacity] = useState(null);
  const [goals, setGoals] = useState([]);
  const [error, setError] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [contributing, setContributing] = useState(null);

  async function load() {
    try {
      const data = await api.get(`/goals?context=${context}`);
      setCapacity(data.capacity);
      setGoals(data.goals ?? []);
      setError(null);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => { load(); }, [context]);

  async function handleDelete(goal) {
    if (!window.confirm(`Excluir a meta "${goal.name}"?`)) return;
    await api.del(`/goals/${goal.id}`);
    load();
  }

  const activeGoals = goals.filter((g) => g.status === 'ativa');
  const showOverviewCuts = capacity?.surplus < 0 && capacity?.overview_plan?.suggestions?.length > 0;

  return (
    <div>
      <div className="app-topline">
        <div className="app-title">Metas</div>
        <button
          type="button"
          className="btn accent"
          onClick={() => { setEditing(null); setShowModal(true); }}
        >
          + Nova meta
        </button>
      </div>

      {error && <p className="error-text">{error}</p>}

      {capacity && (
        <div className="panel">
          <h4 style={{ marginTop: 0 }}>Capacidade do orçamento</h4>
          <p className="muted" style={{ marginBottom: 14 }}>
            Renda recorrente menos fixas, parcelas ativas e média real dos variáveis (só nos meses em que houve gasto).
          </p>
          <div className="metrics-row goal-metrics">
            <div className="ledger-cell teal">
              <span className="lbl">Renda recorrente</span>
              {formatCurrency(capacity.recurring_income)}
            </div>
            <div className="ledger-cell rust">
              <span className="lbl">Fixas</span>
              {formatCurrency(capacity.fixed_recurring)}
            </div>
            <div className="ledger-cell rust">
              <span className="lbl">Parcelas / mês</span>
              {formatCurrency(capacity.installment_burden)}
            </div>
            <div className="ledger-cell rust">
              <span className="lbl">Variáveis (média)</span>
              {formatCurrency(capacity.variable_average)}
            </div>
            <div className={`ledger-cell ${capacity.surplus >= 0 ? 'teal' : 'rust'}`}>
              <span className="lbl">Sobra livre / mês</span>
              {formatCurrency(capacity.surplus)}
            </div>
          </div>
          {showOverviewCuts && (
            <CutPlanTable plan={capacity.overview_plan} title="Orçamento no vermelho — onde recuperar sobra" />
          )}
        </div>
      )}

      {goals.length === 0 && !error && (
        <div className="panel">
          <p className="muted" style={{ margin: 0 }}>
            Nenhuma meta ainda. Cadastre algo como “carro”, “viagem” ou “reserva de emergência” e o sistema
            calcula quanto guardar e um plano de cortes sob medida para o buraco da meta.
          </p>
        </div>
      )}

      {goals.map((goal) => (
        <GoalCard
          key={goal.id}
          goal={goal}
          onEdit={(g) => { setEditing(g); setShowModal(true); }}
          onContribute={setContributing}
          onDelete={handleDelete}
        />
      ))}

      {activeGoals.length > 0 && activeGoals.every((g) => g.fits) && (
        <div className="panel">
          <p className="muted" style={{ margin: 0 }}>
            Todas as metas ativas cabem na sobra atual. Os planos de corte só aparecem quando o valor mensal estoura o caixa.
          </p>
        </div>
      )}

      {showModal && (
        <MetaModal
          context={context}
          goal={editing}
          onClose={() => { setShowModal(false); setEditing(null); }}
          onSaved={load}
        />
      )}
      {contributing && (
        <ContributeModal
          goal={contributing}
          onClose={() => setContributing(null)}
          onSaved={load}
        />
      )}
    </div>
  );
}
