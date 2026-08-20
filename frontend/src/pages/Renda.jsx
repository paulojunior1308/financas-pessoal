import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { formatCurrency } from '../components/LedgerCell';
import { RendaModal } from '../components/RendaModal';
import { useApp } from '../context/AppContext';

function IncomeRow({ item, onEdit, onDelete }) {
  return (
    <tr>
      <td>
        {item.description}
        {item.is_projected && <span className="badge teal" style={{ marginLeft: 8 }}>fixo</span>}
        {item.is_recurring && !item.is_projected && <span className="badge teal" style={{ marginLeft: 8 }}>fixo</span>}
      </td>
      <td style={{ fontFamily: 'var(--font-mono)', textAlign: 'right' }}>{formatCurrency(item.amount)}</td>
      <td style={{ textAlign: 'right' }}>
        {!item.is_projected && (
          <div className="row-actions">
            <button type="button" className="btn secondary" onClick={() => onEdit(item)}>Editar</button>
            <button type="button" className="btn secondary" onClick={() => onDelete(item.id)}>Excluir</button>
          </div>
        )}
      </td>
    </tr>
  );
}

function BucketBlock({ label, bucket, onEdit, onDelete }) {
  if (bucket.items.length === 0) return null;
  return (
    <div className="expense-bucket">
      <div className="expense-bucket-head">
        <span className="expense-bucket-title">{label}</span>
        <span className="expense-bucket-total" style={{ color: 'var(--teal)' }}>{formatCurrency(bucket.total)}</span>
      </div>
      <table className="ledger compact">
        <tbody>
          {bucket.items.map((item) => (
            <IncomeRow
              key={item.is_projected ? `fixed-${item.id}` : item.id}
              item={item}
              onEdit={onEdit}
              onDelete={onDelete}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Renda() {
  const { context } = useApp();
  const [grouped, setGrouped] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState(null);

  async function load() {
    try {
      setGrouped(await api.get(`/income/grouped?context=${context}`));
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => { load(); }, [context]);

  async function handleDelete(id) {
    await api.del(`/income/${id}`);
    load();
  }

  function handleEdit(item) {
    setEditing(item);
    setShowModal(true);
  }

  function closeModal() {
    setShowModal(false);
    setEditing(null);
  }

  return (
    <div>
      <div className="app-topline">
        <div className="app-title">Renda</div>
        <button type="button" className="btn accent" onClick={() => { setEditing(null); setShowModal(true); }}>
          + Nova renda
        </button>
      </div>

      {error && <p className="error-text">{error}</p>}

      {grouped && grouped.fixed.length > 0 && (
        <div className="panel">
          <h4>Salários fixos (todo mês)</h4>
          <p className="muted" style={{ marginBottom: 14 }}>
            Cadastre aqui o adiantamento do dia 15 e o salário do dia 30 — entram automaticamente na previsão.
          </p>
          <table className="ledger">
            <tbody>
              {grouped.fixed.map((item) => {
                const day = new Date(`${item.received_at}T12:00:00`).getDate();
                const bucket = day <= 15 ? 15 : 30;
                return (
                  <tr key={item.id}>
                    <td>{item.description}</td>
                    <td style={{ color: 'var(--ink-faint)' }}>Dia {bucket}</td>
                    <td style={{ fontFamily: 'var(--font-mono)', textAlign: 'right' }}>{formatCurrency(item.amount)}</td>
                    <td style={{ textAlign: 'right' }}>
                      <div className="row-actions">
                        <button type="button" className="btn secondary" onClick={() => handleEdit(item)}>Editar</button>
                        <button type="button" className="btn secondary" onClick={() => handleDelete(item.id)}>Excluir</button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <div className="panel">
        <h4>Renda por mês</h4>
        {grouped?.months.length === 0 && grouped?.fixed.length === 0 && (
          <p className="muted">Nenhuma renda cadastrada. Comece pelos salários fixos do dia 15 e 30.</p>
        )}
        {grouped && (
          <div className="expense-month-list">
            {grouped.months.map((month) => (
              <details className="expense-month" key={month.key} open={month.key === grouped.months[0]?.key}>
                <summary className="expense-month-summary">
                  <span>{month.label}</span>
                  <span className="expense-month-total" style={{ color: 'var(--teal)' }}>{formatCurrency(month.total)}</span>
                </summary>
                <BucketBlock label="Recebimentos dia 15" bucket={month.buckets[15]} onEdit={handleEdit} onDelete={handleDelete} />
                <BucketBlock label="Recebimentos dia 30" bucket={month.buckets[30]} onEdit={handleEdit} onDelete={handleDelete} />
              </details>
            ))}
          </div>
        )}
      </div>

      {showModal && <RendaModal income={editing} onClose={closeModal} onSaved={load} />}
    </div>
  );
}
