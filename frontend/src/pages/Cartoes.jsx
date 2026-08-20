import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { formatCurrency } from '../components/LedgerCell';
import { useApp } from '../context/AppContext';

function CardForm({ initial, onSubmit, onCancel, error }) {
  const [name, setName] = useState(initial?.name ?? '');
  const [closingDay, setClosingDay] = useState(initial?.closing_day ?? 1);
  const [dueDay, setDueDay] = useState(initial?.due_day ?? 10);
  const [limitAmount, setLimitAmount] = useState(initial?.limit_amount != null ? String(initial.limit_amount) : '');

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit({
          name,
          closing_day: Number(closingDay),
          due_day: Number(dueDay),
          limit_amount: limitAmount ? Number(limitAmount) : null,
        });
      }}
    >
      <div className="field">
        <label>Nome</label>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex: Nubank" required />
      </div>
      <div className="row-flex">
        <div className="field">
          <label>Dia de fechamento</label>
          <input type="number" min="1" max="31" value={closingDay} onChange={(e) => setClosingDay(e.target.value)} required />
        </div>
        <div className="field">
          <label>Dia de vencimento</label>
          <input type="number" min="1" max="31" value={dueDay} onChange={(e) => setDueDay(e.target.value)} required />
        </div>
      </div>
      <div className="field">
        <label>Limite</label>
        <input type="number" step="0.01" value={limitAmount} onChange={(e) => setLimitAmount(e.target.value)} placeholder="R$ 0,00" />
      </div>
      {error && <p className="error-text">{error}</p>}
      <div className="row-actions">
        {onCancel && (
          <button type="button" className="btn secondary" onClick={onCancel}>Cancelar</button>
        )}
        <button type="submit" className="btn">{initial ? 'Salvar alterações' : 'Salvar cartão'}</button>
      </div>
    </form>
  );
}

export function Cartoes() {
  const { context } = useApp();
  const [cards, setCards] = useState([]);
  const [invoices, setInvoices] = useState({});
  const [showForm, setShowForm] = useState(false);
  const [editingCard, setEditingCard] = useState(null);
  const [error, setError] = useState(null);

  async function load() {
    const data = await api.get(`/credit-cards?context=${context}`);
    setCards(data);
    const invoiceEntries = await Promise.all(
      data.map(async (c) => [c.id, await api.get(`/credit-cards/${c.id}/invoice`)]),
    );
    setInvoices(Object.fromEntries(invoiceEntries));
  }

  useEffect(() => { load(); }, [context]);

  async function handleCreate(values) {
    setError(null);
    try {
      await api.post('/credit-cards', { context, ...values });
      setShowForm(false);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleUpdate(values) {
    setError(null);
    try {
      await api.patch(`/credit-cards/${editingCard.id}`, values);
      setEditingCard(null);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDelete(id) {
    if (!window.confirm('Excluir este cartão? Gastos vinculados ficarão sem cartão.')) return;
    await api.del(`/credit-cards/${id}`);
    load();
  }

  return (
    <div>
      <div className="app-topline">
        <div className="app-title">Cartões</div>
        <button type="button" className="btn accent" onClick={() => { setEditingCard(null); setShowForm((s) => !s); }}>+ Novo cartão</button>
      </div>

      {showForm && !editingCard && (
        <div className="panel">
          <h4>Novo cartão</h4>
          <CardForm onSubmit={handleCreate} onCancel={() => setShowForm(false)} error={error} />
        </div>
      )}

      {cards.map((card) => (
        <div className="panel" key={card.id}>
          {editingCard?.id === card.id ? (
            <>
              <h4>Editar cartão</h4>
              <CardForm
                initial={card}
                onSubmit={handleUpdate}
                onCancel={() => { setEditingCard(null); setError(null); }}
                error={error}
              />
            </>
          ) : (
            <>
              <div className="app-topline" style={{ marginBottom: 12 }}>
                <h4 style={{ margin: 0 }}>{card.name}</h4>
                <div className="row-actions">
                  <button type="button" className="btn secondary" onClick={() => { setShowForm(false); setEditingCard(card); setError(null); }}>
                    Editar
                  </button>
                  <button type="button" className="btn secondary" onClick={() => handleDelete(card.id)}>Excluir</button>
                </div>
              </div>
              <p className="muted">
                Fecha dia {card.closing_day} · Vence dia {card.due_day}
                {card.due_day === 15 ? ' · adiantamento (dia 15)' : ' · salário (dia 30)'}
                {card.limit_amount != null && ` · Limite ${formatCurrency(card.limit_amount)}`}
              </p>
              <div className="ledger-cell rust">
                <span className="lbl">Fatura atual</span>
                {formatCurrency(invoices[card.id]?.total ?? 0)}
              </div>
            </>
          )}
        </div>
      ))}
      {cards.length === 0 && !showForm && <p className="muted">Nenhum cartão cadastrado.</p>}
    </div>
  );
}
