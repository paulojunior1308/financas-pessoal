import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { NovoGastoModal } from '../components/NovoGastoModal';
import { ExpensesByMonth, ExpensesByCard } from '../components/ExpenseGroups';
import { useApp } from '../context/AppContext';

export function Gastos({ title = 'Gastos' }) {
  const { context } = useApp();
  const [grouped, setGrouped] = useState(null);
  const [view, setView] = useState('month');
  const [showModal, setShowModal] = useState(false);
  const [editingExpense, setEditingExpense] = useState(null);
  const [error, setError] = useState(null);

  async function load() {
    try {
      const groupedRes = await api.get(`/expenses/grouped?context=${context}`);
      setGrouped(groupedRes);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => { load(); }, [context]);

  async function handleDelete(expense) {
    const isInstallment = expense.installment_current && expense.installment_total;
    const isFixed = expense.type === 'fixa' || expense.is_projected;
    const message = isInstallment
      ? `Excluir "${expense.description}" e todas as parcelas (${expense.installment_total}x) nos outros meses?`
      : isFixed
        ? `Excluir "${expense.description}" de todos os meses? Contas fixas aparecem em todos os meses a partir de um único cadastro.`
        : `Excluir "${expense.description}"?`;
    if (!window.confirm(message)) return;
    await api.del(`/expenses/${expense.id}`);
    load();
  }

  function handleEdit(expense) {
    setEditingExpense(expense);
    setShowModal(true);
  }

  function closeModal() {
    setShowModal(false);
    setEditingExpense(null);
  }

  return (
    <div>
      <div className="app-topline">
        <div className="app-title">{title}</div>
        <button type="button" className="btn accent" onClick={() => { setEditingExpense(null); setShowModal(true); }}>+ Novo gasto</button>
      </div>

      <div className="toggle-row" style={{ maxWidth: 360 }}>
        <button type="button" className={`btn ${view === 'month' ? 'accent' : 'secondary'}`} onClick={() => setView('month')}>
          Por mês
        </button>
        <button type="button" className={`btn ${view === 'card' ? 'accent' : 'secondary'}`} onClick={() => setView('card')}>
          Por cartão
        </button>
      </div>

      {error && <p className="error-text">{error}</p>}

      <div className="panel">
        {grouped && view === 'month' && (
          <ExpensesByMonth
            months={grouped.months}
            currentMonth={grouped.current_month}
            onDelete={handleDelete}
            onEdit={handleEdit}
          />
        )}
        {grouped && view === 'card' && (
          <ExpensesByCard
            byCard={grouped.by_card}
            onDelete={handleDelete}
            onEdit={handleEdit}
          />
        )}
      </div>

      {showModal && (
        <NovoGastoModal
          expense={editingExpense}
          onClose={closeModal}
          onCreated={load}
        />
      )}
    </div>
  );
}
