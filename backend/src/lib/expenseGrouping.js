import {
  cardPaymentBucket,
  resolveExpenseMonthKey,
  resolveExpensePaymentBucket,
} from './cardBilling.js';

const MONTH_NAMES = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
];

export { resolveExpenseMonthKey, resolveExpensePaymentBucket, cardPaymentBucket };

export function monthKeyFromDate(dateStr) {
  return dateStr.slice(0, 7);
}

export function formatMonthLabel(key) {
  const [year, month] = key.split('-');
  return `${MONTH_NAMES[Number(month) - 1]} ${year}`;
}

/** Adiantamento (≤15) vs salário (≥16), como na planilha J&V. */
export function paymentBucket(dueDay) {
  return dueDay <= 15 ? 15 : 30;
}

export function resolveDueDay(expense, cardById) {
  if (expense.payment_method === 'cartao' && expense.credit_card_id) {
    const card = cardById.get(expense.credit_card_id);
    if (card?.due_day != null) return card.due_day;
  }
  if (expense.pay_day === 15 || expense.pay_day === 30) return expense.pay_day;
  const day = new Date(`${expense.expense_date}T12:00:00`).getDate();
  return day <= 15 ? 15 : 30;
}

function round2(n) {
  return Math.round(n * 100) / 100;
}

function emptyBucket() {
  return { total: 0, cards: {}, fixed: [], other: [] };
}

export function isFixedRecurring(expense) {
  return expense.type === 'fixa' && expense.is_recurring;
}

function addExpenseToMonth(monthsMap, cardById, cardTotalsMap, expense, monthKey, isProjected = false) {
  if (!monthsMap.has(monthKey)) {
    monthsMap.set(monthKey, {
      key: monthKey,
      label: formatMonthLabel(monthKey),
      buckets: { 15: emptyBucket(), 30: emptyBucket() },
      total: 0,
    });
  }

  const dueDay = resolveDueDay(expense, cardById);
  const bucket = expense.payment_method === 'cartao' && expense.credit_card_id
    ? resolveExpensePaymentBucket(expense, cardById)
    : paymentBucket(dueDay);
  const amount = Number(expense.amount);
  const month = monthsMap.get(monthKey);
  const item = { ...expense, is_projected: isProjected };

  month.total = round2(month.total + amount);
  const b = month.buckets[bucket];
  b.total = round2(b.total + amount);

  if (expense.payment_method === 'cartao' && expense.credit_card_id) {
    const card = cardById.get(expense.credit_card_id);
    const cardId = expense.credit_card_id;
    if (!b.cards[cardId]) {
      b.cards[cardId] = { id: cardId, name: card?.name ?? 'Cartão', due_day: card?.due_day, items: [], total: 0 };
    }
    b.cards[cardId].items.push(item);
    b.cards[cardId].total = round2(b.cards[cardId].total + amount);

    if (!isProjected) {
      if (!cardTotalsMap.has(cardId)) {
        cardTotalsMap.set(cardId, {
          id: cardId,
          name: card?.name ?? 'Cartão',
          due_day: card?.due_day,
          closing_day: card?.closing_day,
          months: {},
          total: 0,
        });
      }
      const ct = cardTotalsMap.get(cardId);
      if (!ct.months[monthKey]) ct.months[monthKey] = { total: 0, items: [] };
      ct.months[monthKey].total = round2(ct.months[monthKey].total + amount);
      ct.months[monthKey].items.push(item);
      ct.total = round2(ct.total + amount);
    }
  } else if (isProjected || isFixedRecurring(expense)) {
    b.fixed.push(item);
  } else {
    b.other.push(item);
  }
}

export function sumFixedForMonth(expenses, cards) {
  const cardById = new Map(cards.map((c) => [c.id, c]));
  let total = 0;
  const buckets = { 15: 0, 30: 0 };
  for (const expense of expenses.filter(isFixedRecurring)) {
    const amount = Number(expense.amount);
    const bucket = resolveExpensePaymentBucket(expense, cardById);
    buckets[bucket] = round2(buckets[bucket] + amount);
    total = round2(total + amount);
  }
  return { total, buckets };
}

export function currentMonthKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

/** Mês atual primeiro, depois futuros em ordem, depois passados do mais recente ao mais antigo. */
export function sortMonthsByProximity(months, referenceKey = currentMonthKey()) {
  const current = [];
  const future = [];
  const past = [];

  for (const month of months) {
    if (month.key === referenceKey) current.push(month);
    else if (month.key > referenceKey) future.push(month);
    else past.push(month);
  }

  future.sort((a, b) => a.key.localeCompare(b.key));
  past.sort((a, b) => b.key.localeCompare(a.key));

  return [...current, ...future, ...past];
}

function normalizeMonthBuckets(month) {
  return {
    ...month,
    buckets: {
      15: {
        ...month.buckets[15],
        cards: Object.values(month.buckets[15].cards).sort((a, b) => a.name.localeCompare(b.name)),
        fixed: month.buckets[15].fixed ?? [],
        other: month.buckets[15].other ?? [],
      },
      30: {
        ...month.buckets[30],
        cards: Object.values(month.buckets[30].cards).sort((a, b) => a.name.localeCompare(b.name)),
        fixed: month.buckets[30].fixed ?? [],
        other: month.buckets[30].other ?? [],
      },
    },
  };
}
export function buildExpenseGroups(expenses, cards) {
  const cardById = new Map(cards.map((c) => [c.id, c]));
  const fixed = expenses.filter(isFixedRecurring);
  const dated = expenses.filter((e) => !isFixedRecurring(e));

  const monthKeys = new Set();
  for (const e of dated) monthKeys.add(resolveExpenseMonthKey(e, cardById));
  for (const col of computePlanningColumns(expenses, cards, 6, 24)) monthKeys.add(col.key);

  const monthsMap = new Map();
  const cardTotalsMap = new Map();

  for (const expense of dated) {
    addExpenseToMonth(monthsMap, cardById, cardTotalsMap, expense, resolveExpenseMonthKey(expense, cardById));
  }

  for (const monthKey of monthKeys) {
    for (const expense of fixed) {
      addExpenseToMonth(monthsMap, cardById, cardTotalsMap, expense, monthKey, true);
    }
  }

  const months = sortMonthsByProximity(
    [...monthsMap.values()].map(normalizeMonthBuckets),
  );

  const by_card = [...cardTotalsMap.values()].sort((a, b) => a.name.localeCompare(b.name));

  return { fixed, months, by_card, current_month: currentMonthKey() };
}

/** Meses na previsão: mínimo + todos os meses com parcelas ainda ativas. */
export function computePlanningColumns(expenses, cards = [], minMonths = 6, maxMonths = 24) {
  const cardById = new Map(cards.map((c) => [c.id, c]));
  const now = new Date();
  const currentKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const monthKeys = new Set();

  for (let i = 0; i < minMonths; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
    monthKeys.add(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  }

  for (const e of expenses) {
    if (!e.installment_total || !e.installment_current) continue;
    if (e.installment_current >= e.installment_total) continue;
    const remaining = e.installment_total - e.installment_current;
    for (let i = 0; i <= remaining; i++) {
      const d = new Date(`${e.expense_date}T12:00:00`);
      d.setMonth(d.getMonth() + i);
      const dateStr = d.toISOString().slice(0, 10);
      let billingMonth = e.billing_month ?? null;
      if (billingMonth) {
        const bd = new Date(`${billingMonth.slice(0, 10)}T12:00:00`);
        bd.setMonth(bd.getMonth() + i);
        billingMonth = bd.toISOString().slice(0, 10);
      }
      const key = resolveExpenseMonthKey({ ...e, expense_date: dateStr, billing_month: billingMonth }, cardById);
      if (key >= currentKey) monthKeys.add(key);
    }
  }

  return [...monthKeys]
    .sort()
    .slice(0, maxMonths)
    .map((key) => ({ key, label: formatMonthLabel(key) }));
}

export function buildCategoryBreakdown(expenses, categories, monthKey, cards = []) {
  const catById = new Map(categories.map((c) => [c.id, c.name]));
  const cardById = new Map(cards.map((c) => [c.id, c]));
  const totals = {};

  for (const e of expenses) {
    if (isFixedRecurring(e)) {
      const name = e.category_id ? (catById.get(e.category_id) ?? 'Sem categoria') : 'Sem categoria';
      totals[name] = round2((totals[name] ?? 0) + Number(e.amount));
      continue;
    }
    const expenseMonth = resolveExpenseMonthKey(e, cardById);
    if (expenseMonth !== monthKey) continue;
    const name = e.category_id ? (catById.get(e.category_id) ?? 'Sem categoria') : 'Sem categoria';
    totals[name] = round2((totals[name] ?? 0) + Number(e.amount));
  }

  return Object.entries(totals)
    .map(([name, value]) => ({ name, value }))
    .filter((item) => item.value > 0)
    .sort((a, b) => b.value - a.value);
}

/**
 * Matriz mensal (dia 15 / dia 30) para visão geral — estilo planilha.
 */
export function buildMonthlyMatrix(expenses, cards, columns) {
  const cardById = new Map(cards.map((c) => [c.id, c]));
  const fixed = expenses.filter(isFixedRecurring);
  const dated = expenses.filter((e) => !isFixedRecurring(e));

  const matrix = {
    15: Object.fromEntries(columns.map((c) => [c.key, 0])),
    30: Object.fromEntries(columns.map((c) => [c.key, 0])),
    total: Object.fromEntries(columns.map((c) => [c.key, 0])),
  };

  for (const expense of dated) {
    const monthKey = resolveExpenseMonthKey(expense, cardById);
    if (!(monthKey in matrix.total)) continue;
    const bucket = resolveExpensePaymentBucket(expense, cardById);
    const amount = Number(expense.amount);
    matrix[bucket][monthKey] = round2(matrix[bucket][monthKey] + amount);
    matrix.total[monthKey] = round2(matrix.total[monthKey] + amount);
  }

  for (const expense of fixed) {
    const bucket = resolveExpensePaymentBucket(expense, cardById);
    const amount = Number(expense.amount);
    for (const col of columns) {
      matrix[bucket][col.key] = round2(matrix[bucket][col.key] + amount);
      matrix.total[col.key] = round2(matrix.total[col.key] + amount);
    }
  }

  return { columns, matrix };
}
