import { formatCurrency, formatDateBR } from './LedgerCell';

function installmentLabel(expense) {
  if (expense.installment_current && expense.installment_total) {
    return `${expense.installment_current}/${expense.installment_total}`;
  }
  return null;
}

function ExpenseRow({ expense, onDelete, onEdit }) {
  const parc = installmentLabel(expense);
  const forecastMonth = expense.billing_month?.slice(0, 7);
  const purchaseMonth = expense.expense_date?.slice(0, 7);
  const showForecast = forecastMonth && forecastMonth !== purchaseMonth;
  return (
    <tr>
      <td>
        {expense.description}
        {expense.is_projected && <span className="badge gold" style={{ marginLeft: 8 }}>fixo</span>}
        {parc && <span className="badge rust" style={{ marginLeft: 8 }}>{parc}</span>}
        {showForecast && (
          <span className="badge teal" style={{ marginLeft: 8 }} title="Mês na previsão">
            prev. {forecastMonth}
          </span>
        )}
      </td>
      <td style={{ color: 'var(--ink-faint)' }}>{expense.category_name || '—'}</td>
      <td style={{ color: 'var(--ink-faint)' }} title="Data da compra">{formatDateBR(expense.expense_date)}</td>
      <td className="num-cell">{formatCurrency(expense.amount)}</td>
      <td style={{ textAlign: 'right' }}>
        <div className="row-actions">
          <button type="button" className="btn secondary" onClick={() => onEdit(expense)}>Editar</button>
          <button type="button" className="btn secondary" onClick={() => onDelete(expense)}>Excluir</button>
        </div>
      </td>
    </tr>
  );
}

function ExpenseCardGroup({ title, subtitle, total, items, monthKey, rowKey, onDelete, onEdit }) {
  if (!items.length) return null;

  const itemKey = rowKey ?? ((e) => e.id);

  return (
    <div className="expense-card-group">
      <div className="expense-card-head">
        <div>
          <span className="expense-card-name">{title}</span>
          {subtitle && <span className="muted"> · {subtitle}</span>}
        </div>
        <span className="expense-card-total">{formatCurrency(total)}</span>
      </div>
      <table className="ledger compact">
        <thead>
          <tr>
            <th>Descrição</th>
            <th>Categoria</th>
            <th>Compra</th>
            <th style={{ textAlign: 'right' }}>Valor</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {items.map((e) => (
            <ExpenseRow
              key={itemKey(e)}
              expense={e}
              onDelete={onDelete}
              onEdit={onEdit}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function BucketSection({ label, bucket, monthKey, onDelete, onEdit }) {
  const hasCards = bucket.cards?.length > 0;
  const hasFixed = bucket.fixed?.length > 0;
  const hasOther = bucket.other?.length > 0;
  if (bucket.total === 0 && !hasCards && !hasFixed && !hasOther) return null;

  const fixedTotal = (bucket.fixed ?? []).reduce((s, e) => s + Number(e.amount), 0);
  const otherTotal = (bucket.other ?? []).reduce((s, e) => s + Number(e.amount), 0);

  return (
    <div className="expense-bucket">
      <div className="expense-bucket-head">
        <span className="expense-bucket-title">{label}</span>
        <span className="expense-bucket-total">{formatCurrency(bucket.total)}</span>
      </div>

      <div className="expense-bucket-cards">
        {bucket.cards?.map((card) => (
          <ExpenseCardGroup
            key={card.id}
            title={card.name}
            subtitle={card.due_day != null ? `vence dia ${card.due_day}` : null}
            total={card.total}
            items={card.items}
            monthKey={monthKey}
            rowKey={(e) => `${e.id}-${monthKey}`}
            onDelete={onDelete}
            onEdit={onEdit}
          />
        ))}

        <ExpenseCardGroup
          title="Contas fixas"
          subtitle="todo mês"
          total={fixedTotal}
          items={bucket.fixed ?? []}
          monthKey={monthKey}
          rowKey={(e) => `${e.id}-${monthKey}-fixo`}
          onDelete={onDelete}
          onEdit={onEdit}
        />

        <ExpenseCardGroup
          title="Outros"
          subtitle="débito, pix, boleto, dinheiro…"
          total={otherTotal}
          items={bucket.other ?? []}
          monthKey={monthKey}
          onDelete={onDelete}
          onEdit={onEdit}
        />
      </div>
    </div>
  );
}

function monthBadge(key, currentMonth) {
  if (key === currentMonth) return <span className="badge teal" style={{ marginLeft: 8 }}>atual</span>;
  if (key > currentMonth) return <span className="badge" style={{ marginLeft: 8 }}>próximo</span>;
  return null;
}

export function ExpensesByMonth({ months, currentMonth, onDelete, onEdit }) {
  if (months.length === 0) {
    return <p className="muted">Nenhum gasto cadastrado.</p>;
  }

  const openKey = currentMonth ?? months[0]?.key;

  return (
    <div className="expense-month-list">
      {months.map((month) => (
        <details className="expense-month" key={month.key} open={month.key === openKey}>
          <summary className="expense-month-summary">
            <span>
              {month.label}
              {monthBadge(month.key, currentMonth)}
            </span>
            <span className="expense-month-total">{formatCurrency(month.total)}</span>
          </summary>
          <BucketSection
            label="Pagamento dia 15 — adiantamento"
            bucket={month.buckets[15]}
            monthKey={month.key}
            onDelete={onDelete}
            onEdit={onEdit}
          />
          <BucketSection
            label="Pagamento dia 30 — salário"
            bucket={month.buckets[30]}
            monthKey={month.key}
            onDelete={onDelete}
            onEdit={onEdit}
          />
        </details>
      ))}
    </div>
  );
}

export function ExpensesByCard({ byCard, onDelete, onEdit }) {
  if (byCard.length === 0) {
    return <p className="muted">Nenhum gasto no cartão cadastrado.</p>;
  }

  return (
    <div className="expense-month-list">
      {byCard.map((card) => (
        <details className="expense-month" key={card.id} open>
          <summary className="expense-month-summary">
            <span>
              {card.name}
              {card.due_day != null && <span className="muted"> · vence dia {card.due_day}</span>}
              {card.closing_day != null && <span className="muted"> · fecha dia {card.closing_day}</span>}
            </span>
            <span className="expense-month-total">{formatCurrency(card.total)}</span>
          </summary>
          {Object.entries(card.months)
            .sort(([a], [b]) => b.localeCompare(a))
            .map(([monthKey, monthData]) => (
              <div className="expense-bucket" key={monthKey}>
                <div className="expense-bucket-head">
                  <span className="expense-bucket-title">Fatura {monthKey}</span>
                  <span className="expense-bucket-total">{formatCurrency(monthData.total)}</span>
                </div>
                <table className="ledger compact">
                  <thead>
                    <tr>
                      <th>Descrição</th>
                      <th>Categoria</th>
                      <th>Compra</th>
                      <th style={{ textAlign: 'right' }}>Valor</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {monthData.items.map((e) => (
                      <ExpenseRow key={e.id} expense={e} onDelete={onDelete} onEdit={onEdit} />
                    ))}
                  </tbody>
                </table>
              </div>
            ))}
        </details>
      ))}
    </div>
  );
}
