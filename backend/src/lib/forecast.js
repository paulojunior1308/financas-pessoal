// Previsão financeira: combina gastos fixos recorrentes, parcelas futuras já
// assumidas e a média das despesas variáveis para projetar os próximos meses.

function addMonths(date, n) {
  const d = new Date(date);
  d.setMonth(d.getMonth() + n);
  return d;
}

function monthKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

/**
 * @param {Array} expenses - linhas da tabela `expenses` (histórico + parceladas já lançadas)
 * @param {Array} incomes - linhas da tabela `income`
 * @param {number} monthsAhead - 1 a 3
 */
export function buildForecast(expenses, incomes, monthsAhead = 1) {
  const now = new Date();

  const fixedRecurring = expenses.filter((e) => e.type === 'fixa' && e.is_recurring);
  const fixedRecurringTotal = fixedRecurring.reduce((sum, e) => sum + Number(e.amount), 0);

  const variableExpenses = expenses.filter((e) => e.type === 'variavel');
  const last3MonthsVariable = variableExpenses.filter((e) => {
    const d = new Date(e.expense_date);
    return d >= addMonths(now, -3);
  });
  const variableAverage = last3MonthsVariable.length
    ? last3MonthsVariable.reduce((sum, e) => sum + Number(e.amount), 0) / 3
    : 0;

  const recurringIncome = incomes
    .filter((i) => i.is_recurring)
    .reduce((sum, i) => sum + Number(i.amount), 0);

  const months = [];
  for (let i = 1; i <= monthsAhead; i++) {
    const targetMonth = addMonths(now, i);
    const key = monthKey(targetMonth);

    const installmentsDue = expenses
      .filter((e) => e.installment_current && e.installment_total)
      .filter((e) => {
        const remaining = e.installment_total - e.installment_current;
        return remaining >= i;
      })
      .reduce((sum, e) => sum + Number(e.amount), 0);

    const projectedExpense = fixedRecurringTotal + installmentsDue + variableAverage;

    months.push({
      month: key,
      projected_income: recurringIncome,
      projected_expense: Math.round(projectedExpense * 100) / 100,
      projected_balance: Math.round((recurringIncome - projectedExpense) * 100) / 100,
      breakdown: {
        fixed_recurring: fixedRecurringTotal,
        installments_due: installmentsDue,
        variable_average: Math.round(variableAverage * 100) / 100,
      },
    });
  }

  return months;
}
