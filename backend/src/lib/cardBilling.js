/**
 * Ciclo de fatura do cartão e mês de pagamento na planilha.
 *
 * Compra no dia do fechamento (ou depois) entra na fatura que fecha no mês seguinte.
 * Ex.: fechamento 24 — compras de 24/08 a 23/09 aparecem na fatura de setembro.
 */

export function cardPaymentBucket(dueDay) {
  return dueDay === 15 ? 15 : 30;
}

/** Mês (YYYY-MM) em que a fatura da compra será paga, pelo dia de fechamento. */
export function cardClosingMonthKey(expenseDateStr, closingDay) {
  const d = new Date(`${expenseDateStr}T12:00:00`);
  let year = d.getFullYear();
  let month = d.getMonth();
  const day = d.getDate();

  if (day >= closingDay) {
    month += 1;
    if (month > 11) {
      month = 0;
      year += 1;
    }
  }

  return `${year}-${String(month + 1).padStart(2, '0')}`;
}

/** Mês de pagamento para contas no dia 15/30 (não cartão). Depois do dia de pagamento → mês seguinte. */
export function payDayMonthKey(expenseDateStr, payDay) {
  const d = new Date(`${expenseDateStr}T12:00:00`);
  let year = d.getFullYear();
  let month = d.getMonth();
  const day = d.getDate();

  if (payDay === 15 && day > 15) {
    month += 1;
    if (month > 11) {
      month = 0;
      year += 1;
    }
  } else if (payDay === 30 && day > 30) {
    month += 1;
    if (month > 11) {
      month = 0;
      year += 1;
    }
  }

  return `${year}-${String(month + 1).padStart(2, '0')}`;
}

export function resolveExpenseMonthKey(expense, cardById) {
  if (expense.billing_month) {
    return expense.billing_month.slice(0, 7);
  }
  if (expense.payment_method === 'cartao' && expense.credit_card_id) {
    const card = cardById.get(expense.credit_card_id);
    if (card?.closing_day != null) {
      return cardClosingMonthKey(expense.expense_date, card.closing_day);
    }
  }
  if (expense.pay_day === 15 || expense.pay_day === 30) {
    return payDayMonthKey(expense.expense_date, expense.pay_day);
  }
  return expense.expense_date.slice(0, 7);
}

export function resolveExpensePaymentBucket(expense, cardById) {
  if (expense.payment_method === 'cartao' && expense.credit_card_id) {
    const card = cardById.get(expense.credit_card_id);
    if (card?.due_day != null) return cardPaymentBucket(card.due_day);
  }
  if (expense.pay_day === 15 || expense.pay_day === 30) return expense.pay_day;
  const day = new Date(`${expense.expense_date}T12:00:00`).getDate();
  return day <= 15 ? 15 : 30;
}

/** Ciclo de fatura vigente em uma data de referência (fechamento inclusivo no início). */
export function currentInvoiceCycle(referenceDate, closingDay) {
  const ref = referenceDate instanceof Date ? referenceDate : new Date(`${referenceDate}T12:00:00`);
  const closingThisMonth = new Date(ref.getFullYear(), ref.getMonth(), closingDay);
  const cycleEnd =
    ref <= closingThisMonth
      ? closingThisMonth
      : new Date(ref.getFullYear(), ref.getMonth() + 1, closingDay);
  const cycleStart = new Date(cycleEnd.getFullYear(), cycleEnd.getMonth() - 1, closingDay);
  return {
    cycleStart: cycleStart.toISOString().slice(0, 10),
    cycleEnd: cycleEnd.toISOString().slice(0, 10),
  };
}
