import { formatMonthLabel, monthKeyFromDate, paymentBucket } from './expenseGrouping.js';

function round2(n) {
  return Math.round(n * 100) / 100;
}

/** Dia do recebimento → bucket 15 ou 30. */
export function incomePayDay(income) {
  const day = new Date(`${income.received_at}T12:00:00`).getDate();
  return paymentBucket(day);
}

export function buildReceivedAt(payDay, monthKey) {
  const [year, month] = monthKey.split('-').map(Number);
  const day = payDay === 15 ? 15 : 30;
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/**
 * Matriz de renda por mês e bucket (15/30).
 * Fixos (`is_recurring`) entram em todos os meses; avulsos só no mês da data.
 */
export function buildIncomeMatrix(incomes, columns) {
  const matrix = {
    15: Object.fromEntries(columns.map((c) => [c.key, 0])),
    30: Object.fromEntries(columns.map((c) => [c.key, 0])),
    total: Object.fromEntries(columns.map((c) => [c.key, 0])),
  };

  for (const income of incomes) {
    const bucket = incomePayDay(income);
    const amount = Number(income.amount);

    if (income.is_recurring) {
      for (const col of columns) {
        matrix[bucket][col.key] = round2(matrix[bucket][col.key] + amount);
        matrix.total[col.key] = round2(matrix.total[col.key] + amount);
      }
    } else {
      const monthKey = monthKeyFromDate(income.received_at);
      if (monthKey in matrix.total) {
        matrix[bucket][monthKey] = round2(matrix[bucket][monthKey] + amount);
        matrix.total[monthKey] = round2(matrix.total[monthKey] + amount);
      }
    }
  }

  return matrix;
}

export function buildMonthBalance(columns, incomeMatrix, expenseMatrix) {
  return columns.map((col) => {
    const renda15 = incomeMatrix[15][col.key] ?? 0;
    const renda30 = incomeMatrix[30][col.key] ?? 0;
    const desp15 = expenseMatrix[15][col.key] ?? 0;
    const desp30 = expenseMatrix[30][col.key] ?? 0;
    const rendaTotal = incomeMatrix.total[col.key] ?? 0;
    const despTotal = expenseMatrix.total[col.key] ?? 0;

    return {
      month: col.key,
      label: col.label,
      renda_15: renda15,
      despesas_15: desp15,
      saldo_15: round2(renda15 - desp15),
      renda_30: renda30,
      despesas_30: desp30,
      saldo_30: round2(renda30 - desp30),
      renda_total: rendaTotal,
      despesas_total: despTotal,
      saldo_total: round2(rendaTotal - despTotal),
    };
  });
}

/** Agrupa renda por mês para a tela de cadastro. */
export function buildIncomeGroups(incomes, monthKeys) {
  const fixed = incomes
    .filter((i) => i.is_recurring)
    .sort((a, b) => incomePayDay(a) - incomePayDay(b) || a.description.localeCompare(b.description));

  const months = monthKeys.map((key) => {
    const buckets = { 15: [], 30: [] };
    let total = 0;

    for (const inc of fixed) {
      const bucket = incomePayDay(inc);
      buckets[bucket].push({ ...inc, is_projected: true });
      total += Number(inc.amount);
    }

    for (const inc of incomes.filter((i) => !i.is_recurring && monthKeyFromDate(i.received_at) === key)) {
      const bucket = incomePayDay(inc);
      buckets[bucket].push(inc);
      total += Number(inc.amount);
    }

    return {
      key,
      label: formatMonthLabel(key),
      buckets: {
        15: { items: buckets[15], total: round2(buckets[15].reduce((s, i) => s + Number(i.amount), 0)) },
        30: { items: buckets[30], total: round2(buckets[30].reduce((s, i) => s + Number(i.amount), 0)) },
      },
      total: round2(total),
    };
  }).filter((m) => m.total > 0 || monthKeys.indexOf(m.key) < 3);

  return { fixed, months };
}

export function monthKeysAhead(count = 6) {
  const now = new Date();
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  });
}
