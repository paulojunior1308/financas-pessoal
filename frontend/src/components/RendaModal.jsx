import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { useApp } from '../context/AppContext';

export function RendaModal({ onClose, onSaved, income = null }) {
  const isEdit = Boolean(income);
  const { context } = useApp();
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [isFixed, setIsFixed] = useState(true);
  const [payDay, setPayDay] = useState(15);
  const [receivedAt, setReceivedAt] = useState(() => new Date().toISOString().slice(0, 10));
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!income) return;
    setDescription(income.description);
    setAmount(String(income.amount));
    setIsFixed(income.is_recurring);
    const day = new Date(`${income.received_at}T12:00:00`).getDate();
    setPayDay(day <= 15 ? 15 : 30);
    setReceivedAt(income.received_at);
  }, [income]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const payload = {
        description,
        amount: Number(amount),
        is_recurring: isFixed,
        pay_day: Number(payDay),
        received_at: isFixed ? undefined : receivedAt,
      };

      if (isEdit) {
        await api.patch(`/income/${income.id}`, payload);
      } else {
        await api.post('/income', { context, ...payload, received_at: isFixed ? undefined : receivedAt });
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
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <h3 style={{ marginBottom: 18 }}>{isEdit ? 'Editar renda' : 'Nova renda'}</h3>
        <form onSubmit={handleSubmit}>
          <div className="field">
            <label>Descrição</label>
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ex: Adiantamento, Salário, Bônus…"
              required
            />
          </div>
          <div className="field">
            <label>Valor</label>
            <input type="number" step="0.01" min="0" value={amount} onChange={(e) => setAmount(e.target.value)} required />
          </div>
          <label>Tipo</label>
          <div className="toggle-row">
            <button type="button" className={`btn ${isFixed ? 'accent' : 'secondary'}`} onClick={() => setIsFixed(true)}>
              Fixo (todo mês)
            </button>
            <button type="button" className={`btn ${!isFixed ? 'accent' : 'secondary'}`} onClick={() => setIsFixed(false)}>
              Avulso
            </button>
          </div>
          <label>Recebe no dia</label>
          <div className="toggle-row">
            <button type="button" className={`btn ${payDay === 15 ? 'accent' : 'secondary'}`} onClick={() => setPayDay(15)}>
              Dia 15
            </button>
            <button type="button" className={`btn ${payDay === 30 ? 'accent' : 'secondary'}`} onClick={() => setPayDay(30)}>
              Dia 30
            </button>
          </div>
          {!isFixed && (
            <div className="field">
              <label>Data do recebimento</label>
              <input type="date" value={receivedAt} onChange={(e) => setReceivedAt(e.target.value)} required />
            </div>
          )}
          {isFixed && (
            <p className="muted" style={{ marginBottom: 14, fontSize: 13 }}>
              Este valor entra automaticamente todo mês no dia {payDay}.
            </p>
          )}
          {error && <p className="error-text">{error}</p>}
          <div className="row-flex" style={{ marginTop: 6 }}>
            <button type="button" className="btn secondary" style={{ flex: 1 }} onClick={onClose}>Cancelar</button>
            <button type="submit" className="btn" style={{ flex: 1 }} disabled={saving}>
              {saving ? 'Salvando…' : 'Salvar'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
