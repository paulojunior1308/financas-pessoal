import { useState } from 'react';
import { api } from '../lib/api';

export function MetaModal({ onClose, onSaved, goal = null, context }) {
  const isEdit = Boolean(goal);
  const [name, setName] = useState(goal?.name ?? '');
  const [targetAmount, setTargetAmount] = useState(goal ? String(goal.target_amount) : '');
  const [currentAmount, setCurrentAmount] = useState(goal ? String(goal.current_amount ?? 0) : '0');
  const [mode, setMode] = useState(goal?.deadline ? 'deadline' : 'months');
  const [deadline, setDeadline] = useState(goal?.deadline ? String(goal.deadline).slice(0, 10) : '');
  const [targetMonths, setTargetMonths] = useState(goal?.target_months ? String(goal.target_months) : '12');
  const [monthlyContribution, setMonthlyContribution] = useState(
    goal?.monthly_contribution != null ? String(goal.monthly_contribution) : '',
  );
  const [notes, setNotes] = useState(goal?.notes ?? '');
  const [status, setStatus] = useState(goal?.status ?? 'ativa');
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const payload = {
        name,
        target_amount: Number(targetAmount),
        current_amount: Number(currentAmount || 0),
        deadline: mode === 'deadline' ? deadline || null : null,
        target_months: mode === 'months' ? Number(targetMonths) : null,
        monthly_contribution: monthlyContribution === '' ? null : Number(monthlyContribution),
        notes: notes || null,
      };

      if (isEdit) {
        await api.patch(`/goals/${goal.id}`, { ...payload, status });
      } else {
        await api.post('/goals', { context, ...payload });
      }
      onSaved?.();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(ev) => ev.stopPropagation()}>
        <h3 style={{ marginBottom: 18 }}>{isEdit ? 'Editar meta' : 'Nova meta'}</h3>
        <form onSubmit={handleSubmit}>
          <div className="field">
            <label>O que você quer alcançar</label>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex: Comprar um carro" required />
          </div>
          <div className="row-flex">
            <div className="field">
              <label>Valor da meta</label>
              <input type="number" step="0.01" min="1" value={targetAmount} onChange={(e) => setTargetAmount(e.target.value)} required />
            </div>
            <div className="field">
              <label>Já guardado</label>
              <input type="number" step="0.01" min="0" value={currentAmount} onChange={(e) => setCurrentAmount(e.target.value)} />
            </div>
          </div>

          <label>Prazo</label>
          <div className="toggle-row" style={{ marginBottom: 14 }}>
            <button type="button" className={`btn ${mode === 'months' ? 'accent' : 'secondary'}`} onClick={() => setMode('months')}>
              Em meses
            </button>
            <button type="button" className={`btn ${mode === 'deadline' ? 'accent' : 'secondary'}`} onClick={() => setMode('deadline')}>
              Data final
            </button>
          </div>
          {mode === 'months' ? (
            <div className="field">
              <label>Em quantos meses</label>
              <input type="number" min="1" max="120" value={targetMonths} onChange={(e) => setTargetMonths(e.target.value)} required />
            </div>
          ) : (
            <div className="field">
              <label>Data limite</label>
              <input type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} required />
            </div>
          )}

          <div className="field">
            <label>Quanto quer guardar por mês (opcional)</label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={monthlyContribution}
              onChange={(e) => setMonthlyContribution(e.target.value)}
              placeholder="Deixe vazio para o sistema sugerir"
            />
          </div>

          {isEdit && (
            <>
              <label>Status</label>
              <div className="toggle-row" style={{ marginBottom: 14 }}>
                {[
                  { value: 'ativa', label: 'Ativa' },
                  { value: 'pausada', label: 'Pausada' },
                  { value: 'concluida', label: 'Concluída' },
                ].map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    className={`btn ${status === opt.value ? 'accent' : 'secondary'}`}
                    onClick={() => setStatus(opt.value)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </>
          )}

          <div className="field">
            <label>Notas</label>
            <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Opcional" />
          </div>

          {error && <p className="error-text">{error}</p>}
          <div className="row-flex" style={{ marginTop: 6 }}>
            <button type="button" className="btn secondary" style={{ flex: 1 }} onClick={onClose}>Cancelar</button>
            <button type="submit" className="btn" style={{ flex: 1 }} disabled={saving}>
              {saving ? 'Salvando…' : isEdit ? 'Salvar' : 'Criar meta'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function ContributeModal({ goal, onClose, onSaved }) {
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await api.post(`/goals/${goal.id}/contributions`, {
        amount: Number(amount),
        note: note || null,
      });
      onSaved?.();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(ev) => ev.stopPropagation()}>
        <h3 style={{ marginBottom: 18 }}>Guardar para {goal.name}</h3>
        <form onSubmit={handleSubmit}>
          <div className="field">
            <label>Valor guardado agora</label>
            <input type="number" step="0.01" min="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} required />
          </div>
          <div className="field">
            <label>Nota</label>
            <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Opcional" />
          </div>
          {error && <p className="error-text">{error}</p>}
          <div className="row-flex">
            <button type="button" className="btn secondary" style={{ flex: 1 }} onClick={onClose}>Cancelar</button>
            <button type="submit" className="btn accent" style={{ flex: 1 }} disabled={saving}>
              {saving ? 'Salvando…' : 'Registrar'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
