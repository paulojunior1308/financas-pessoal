function addMonths(dateStr, n) {
  const d = new Date(`${dateStr.slice(0, 10)}T12:00:00`);
  d.setMonth(d.getMonth() + n);
  return d.toISOString().slice(0, 10);
}

export function installmentBaseDescription(description) {
  return String(description ?? '').replace(/\s*\(\d+\/\d+\)$/, '').trim();
}

export function isSameInstallmentSeries(a, b) {
  if (!a || !b) return false;
  if (a.installment_group_id && b.installment_group_id) {
    return a.installment_group_id === b.installment_group_id;
  }
  if (!a.installment_total || !b.installment_total) return false;
  if (Number(a.installment_total) !== Number(b.installment_total)) return false;
  if (a.context !== b.context) return false;
  if (a.payment_method !== b.payment_method) return false;
  if ((a.credit_card_id ?? null) !== (b.credit_card_id ?? null)) return false;
  if ((a.pay_day ?? null) !== (b.pay_day ?? null)) return false;
  return installmentBaseDescription(a.description) === installmentBaseDescription(b.description);
}

/**
 * Divide um gasto em N linhas de `expenses`, uma por mês.
 * @param {'total'|'installment'} amountMode - se `amount` é o total da compra ou o valor de cada parcela
 * @param {number} installmentPaid - parcelas já quitadas antes da 1ª gerada (0 = começa na 1)
 */
export function buildExpenseInstallments({
  userId,
  context,
  description,
  amount,
  amountMode = 'total',
  firstExpenseDate,
  firstBillingMonth = null,
  installmentTotal,
  installmentPaid = 0,
  installmentGroupId = null,
  categoryId,
  paymentMethod = 'cartao',
  creditCardId = null,
  payDay = null,
}) {
  const total = Math.max(1, Number(installmentTotal) || 1);
  const paid = Math.max(0, Math.min(Number(installmentPaid) || 0, total - 1));
  const remaining = total - paid;
  const groupId = installmentGroupId ?? crypto.randomUUID();

  const perInstallment =
    amountMode === 'installment'
      ? Math.round(Number(amount) * 100) / 100
      : Math.round((Number(amount) / total) * 100) / 100;

  return Array.from({ length: remaining }, (_, i) => {
    const installmentNumber = paid + i + 1;
    const expenseDate = addMonths(firstExpenseDate, i);
    const billingMonth = firstBillingMonth ? addMonths(firstBillingMonth, i) : null;

    return {
      user_id: userId,
      context,
      description: `${description} (${installmentNumber}/${total})`,
      amount: perInstallment,
      expense_date: expenseDate,
      billing_month: billingMonth,
      type: 'variavel',
      category_id: categoryId ?? null,
      payment_method: paymentMethod,
      credit_card_id: creditCardId,
      pay_day: payDay,
      installment_current: installmentNumber,
      installment_total: total,
      installment_group_id: groupId,
      is_recurring: false,
    };
  });
}

/**
 * Gera o cronograma de `job_payments` de um trabalho: parcelado (projeto) ou
 * recorrente mês a mês (contrato mensal), a partir de um valor total/mensal.
 */
export function buildJobPayments({ jobId, jobType, amount, installmentTotal, startedAt, monthsAhead }) {
  if (jobType === 'recorrente') {
    return Array.from({ length: monthsAhead }, (_, i) => ({
      job_id: jobId,
      amount,
      paid_at: null,
      due_date: addMonths(startedAt, i),
      status: 'pendente',
    }));
  }

  const total = installmentTotal ?? 1;
  const perInstallment = Math.round((amount / total) * 100) / 100;
  return Array.from({ length: total }, (_, i) => ({
    job_id: jobId,
    amount: perInstallment,
    paid_at: null,
    due_date: addMonths(startedAt, i),
    status: 'pendente',
  }));
}
