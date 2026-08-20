import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { useApp } from '../context/AppContext';

const PAYMENT_METHODS = [
  { value: 'dinheiro', label: 'Dinheiro' },
  { value: 'debito', label: 'Débito' },
  { value: 'pix', label: 'Pix' },
  { value: 'boleto', label: 'Boleto' },
  { value: 'cartao', label: 'Cartão' },
];

function InstallmentFields({
  installmentTotal,
  setInstallmentTotal,
  startInstallment,
  setStartInstallment,
  amountMode,
  setAmountMode,
  billingMonth,
}) {
  if (Number(installmentTotal) <= 1) return null;

  const start = Number(startInstallment);
  const total = Number(installmentTotal);
  const endMonthHint = billingMonth
    ? (() => {
        const d = new Date(`${billingMonth}-01T12:00:00`);
        d.setMonth(d.getMonth() + (total - start));
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      })()
    : null;

  return (
    <>
      <label>O valor informado é</label>
      <div className="toggle-row">
        <button type="button" className={`btn ${amountMode === 'installment' ? 'accent' : 'secondary'}`} onClick={() => setAmountMode('installment')}>
          Valor da parcela
        </button>
        <button type="button" className={`btn ${amountMode === 'total' ? 'accent' : 'secondary'}`} onClick={() => setAmountMode('total')}>
          Total da compra
        </button>
      </div>
      <div className="field">
        <label>Lançar a partir da parcela</label>
        <input
          type="number"
          min="1"
          max={total}
          value={startInstallment}
          onChange={(e) => setStartInstallment(e.target.value)}
        />
        <p className="muted" style={{ marginTop: 6, fontSize: 13 }}>
          {start > 1
            ? `Serão lançadas as parcelas ${start} a ${total}.`
            : `Serão lançadas as parcelas 1 a ${total}.`}
          {billingMonth && start === 1 && ` Previsão de ${billingMonth} a ${endMonthHint}.`}
          {billingMonth && start > 1 && ` 1ª parcela lançada na previsão de ${billingMonth}.`}
        </p>
      </div>
    </>
  );
}

export function NovoGastoModal({ onClose, onCreated, expense = null }) {
  const isEdit = Boolean(expense);
  const { context } = useApp();
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [expenseDate, setExpenseDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [billingMonth, setBillingMonth] = useState('');
  const [type, setType] = useState('variavel');
  const [categoryId, setCategoryId] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('pix');
  const [creditCardId, setCreditCardId] = useState('');
  const [payDay, setPayDay] = useState(30);
  const [installmentTotal, setInstallmentTotal] = useState(1);
  const [startInstallment, setStartInstallment] = useState(1);
  const [amountMode, setAmountMode] = useState('installment');
  const [categories, setCategories] = useState([]);
  const [cards, setCards] = useState([]);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.get(`/categories?context=${context}`).then(setCategories).catch(() => {});
    api.get(`/credit-cards?context=${context}`).then(setCards).catch(() => {});
  }, [context]);

  useEffect(() => {
    if (!expense) return;
    setDescription(expense.description);
    setAmount(String(expense.amount));
    setExpenseDate(expense.expense_date);
    setBillingMonth(expense.billing_month ? expense.billing_month.slice(0, 7) : '');
    setType(expense.type);
    setCategoryId(expense.category_id ?? '');
    setPaymentMethod(expense.payment_method);
    setCreditCardId(expense.credit_card_id ?? '');
    setPayDay(expense.pay_day === 15 ? 15 : 30);
    setInstallmentTotal(expense.installment_total ?? 1);
  }, [expense]);

  const selectedCard = cards.find((c) => c.id === creditCardId);
  const showInstallments = !isEdit && type !== 'fixa';

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const payload = {
        description,
        amount: Number(amount),
        expense_date: expenseDate,
        billing_month: billingMonth || null,
        type,
        category_id: categoryId || null,
        payment_method: paymentMethod,
        credit_card_id: paymentMethod === 'cartao' ? creditCardId || null : null,
        pay_day: paymentMethod === 'cartao' ? undefined : Number(payDay),
        is_recurring: type === 'fixa',
      };

      if (isEdit) {
        await api.patch(`/expenses/${expense.id}`, payload);
      } else {
        await api.post('/expenses', {
          context,
          ...payload,
          installment_total: showInstallments ? Number(installmentTotal) : 1,
          start_installment: showInstallments && Number(installmentTotal) > 1
            ? Number(startInstallment)
            : undefined,
          amount_mode: showInstallments && Number(installmentTotal) > 1 ? amountMode : undefined,
        });
      }

      onCreated?.();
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
        <h3 style={{ marginBottom: 18 }}>{isEdit ? 'Editar gasto' : 'Novo gasto'}</h3>
        {isEdit && expense.is_recurring && expense.type === 'fixa' && (
          <p className="muted" style={{ marginBottom: 14 }}>
            Conta fixa — alterações valem para todos os meses.
          </p>
        )}
        {isEdit && expense.installment_current && expense.installment_total && (
          <p className="muted" style={{ marginBottom: 14 }}>
            Parcela {expense.installment_current}/{expense.installment_total} — edita só este lançamento.
          </p>
        )}
        <form onSubmit={handleSubmit}>
          <div className="field">
            <label>Descrição</label>
            <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Ex: C&A" required />
          </div>
          <div className="row-flex">
            <div className="field">
              <label>Valor</label>
              <input type="number" step="0.01" min="0" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="R$ 0,00" required />
            </div>
            <div className="field">
              <label>Data do lançamento</label>
              <input type="date" value={expenseDate} onChange={(e) => setExpenseDate(e.target.value)} required />
            </div>
          </div>
          {type !== 'fixa' && (
            <div className="field">
              <label>Aparecer na previsão de (opcional)</label>
              <input
                type="month"
                value={billingMonth}
                onChange={(e) => setBillingMonth(e.target.value)}
              />
              <p className="muted" style={{ marginTop: 6, fontSize: 13 }}>
                Deixe vazio para calcular automaticamente. Use para lançar agora e prever em outubro, por exemplo.
              </p>
            </div>
          )}
          <label>Tipo</label>
          <div className="toggle-row">
            <button type="button" className={`btn ${type === 'variavel' ? 'accent' : 'secondary'}`} onClick={() => setType('variavel')}>
              Variável
            </button>
            <button type="button" className={`btn ${type === 'fixa' ? 'accent' : 'secondary'}`} onClick={() => setType('fixa')}>
              Fixa (todo mês)
            </button>
          </div>
          {type === 'fixa' && (
            <p className="muted" style={{ marginBottom: 14, fontSize: 13 }}>
              Contas que se repetem todo mês (aluguel, condomínio, internet…). Um cadastro vale para todos os meses na previsão.
            </p>
          )}
          <div className="field">
            <label>Categoria</label>
            <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
              <option value="">Sem categoria</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>Forma de pagamento</label>
            <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
              {PAYMENT_METHODS.map((m) => (
                <option key={m.value} value={m.value}>{m.label}</option>
              ))}
            </select>
          </div>

          {paymentMethod === 'cartao' && (
            <>
              <div className="row-flex">
                <div className="field">
                  <label>Cartão</label>
                  <select value={creditCardId} onChange={(e) => setCreditCardId(e.target.value)} required>
                    <option value="">Selecione</option>
                    {cards.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} · vence dia {c.due_day}
                      </option>
                    ))}
                  </select>
                </div>
                {showInstallments && (
                  <div className="field">
                    <label>Parcelas</label>
                    <input
                      type="number"
                      min="1"
                      max="36"
                      value={installmentTotal}
                      onChange={(e) => {
                        const next = Number(e.target.value) || 1;
                        setInstallmentTotal(next);
                        setStartInstallment((current) => Math.min(current, Math.max(1, next)));
                      }}
                    />
                  </div>
                )}
              </div>
              {selectedCard && (
                <p className="muted" style={{ marginBottom: 14, fontSize: 13 }}>
                  Fechamento dia {selectedCard.closing_day}: sem mês informado acima, a fatura segue a data + fechamento.
                  Vencimento dia {selectedCard.due_day}
                  {selectedCard.due_day === 15 ? ' → adiantamento (dia 15)' : ' → salário (dia 30)'}.
                </p>
              )}
            </>
          )}

          {paymentMethod !== 'cartao' && (
            <>
              <label>Será pago no dia</label>
              <div className="toggle-row" style={{ marginBottom: 14 }}>
                <button type="button" className={`btn ${payDay === 15 ? 'accent' : 'secondary'}`} onClick={() => setPayDay(15)}>
                  Dia 15
                </button>
                <button type="button" className={`btn ${payDay === 30 ? 'accent' : 'secondary'}`} onClick={() => setPayDay(30)}>
                  Dia 30
                </button>
              </div>
              {payDay === 15 && (
                <p className="muted" style={{ marginBottom: 14, fontSize: 13 }}>
                  Lançamentos após o dia 15 entram no pagamento do dia 15 do mês seguinte, salvo se você informar o mês da previsão acima.
                </p>
              )}
              {showInstallments && (
                <div className="field">
                  <label>Parcelas</label>
                  <input
                    type="number"
                    min="1"
                    max="36"
                    value={installmentTotal}
                    onChange={(e) => {
                      const next = Number(e.target.value) || 1;
                      setInstallmentTotal(next);
                      setStartInstallment((current) => Math.min(current, Math.max(1, next)));
                    }}
                  />
                </div>
              )}
            </>
          )}

          {showInstallments && (
            <InstallmentFields
              installmentTotal={installmentTotal}
              setInstallmentTotal={setInstallmentTotal}
              startInstallment={startInstallment}
              setStartInstallment={setStartInstallment}
              amountMode={amountMode}
              setAmountMode={setAmountMode}
              billingMonth={billingMonth}
            />
          )}

          {error && <p className="error-text">{error}</p>}
          <div className="row-flex" style={{ marginTop: 6 }}>
            <button type="button" className="btn secondary" style={{ flex: 1 }} onClick={onClose}>Cancelar</button>
            <button type="submit" className="btn" style={{ flex: 1 }} disabled={saving}>
              {saving ? 'Salvando…' : isEdit ? 'Salvar alterações' : 'Salvar gasto'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
