function round2(n) {
  return Math.round(Number(n) * 100) / 100;
}

function monthsBetween(fromDate, toDate) {
  const from = new Date(`${String(fromDate).slice(0, 10)}T12:00:00`);
  const to = new Date(`${String(toDate).slice(0, 10)}T12:00:00`);
  let months = (to.getFullYear() - from.getFullYear()) * 12 + (to.getMonth() - from.getMonth());
  if (to.getDate() < from.getDate()) months -= 1;
  return Math.max(1, months);
}

function resolveMonthsLeft(goal, now = new Date()) {
  if (goal.deadline) {
    return monthsBetween(now.toISOString().slice(0, 10), goal.deadline);
  }
  if (goal.target_months) {
    const created = new Date(goal.created_at ?? now);
    const elapsed = (now.getFullYear() - created.getFullYear()) * 12 + (now.getMonth() - created.getMonth());
    return Math.max(1, Number(goal.target_months) - Math.max(0, elapsed));
  }
  return 12;
}

function monthKey(dateStr) {
  return String(dateStr).slice(0, 7);
}

function installmentBaseDescription(description) {
  return String(description ?? '').replace(/\s*\(\d+\/\d+\)$/, '').trim();
}

/** Categorias essenciais: cortar pouco. Demais: mais flexíveis. */
const ESSENTIAL_PATTERNS = [
  /aluguel|condom[ií]nio|iptu/i,
  /\b(luz|energia|água|agua|gás|gas)\b/i,
  /internet|telefone|celular|vivo|claro|tim|oi\b/i,
  /sa[uú]de|plano|unimed|amil|sulam[eé]rica|odont/i,
  /escola|faculdade|mensalidade|creche/i,
  /transporte.*(trabalho|trabalhar)|combust[ií]vel|posto|uber.*(trabalho)/i,
  /mercado|supermercado|feira|padaria/i,
  /farm[aá]cia|rem[eé]dio|medicamento/i,
];

const FLEXIBLE_PATTERNS = [
  /delivery|ifood|rappi|uber\s*eats|comida|restaurante|bar|lanch/i,
  /streaming|netflix|spotify|disney|hbo|prime|assinatura/i,
  /lazer|viagem|cinema|show|festa|hobby/i,
  /roupa|sapato|moda|shopping|c&a|renner|zara|shein/i,
  /eletr[oô]nico|games?|steam|playstation|xbox/i,
  /beleza|sal[aã]o|barbearia|est[eé]tica/i,
  /pet\b|ração.*extra/i,
];

function classifyCategory(name) {
  const label = name || 'Sem categoria';
  if (ESSENTIAL_PATTERNS.some((re) => re.test(label))) {
    return { kind: 'essencial', maxCutRate: 0.12, priority: 3 };
  }
  if (FLEXIBLE_PATTERNS.some((re) => re.test(label))) {
    return { kind: 'flexível', maxCutRate: 0.55, priority: 1 };
  }
  if (/sem categoria/i.test(label)) {
    return { kind: 'indefinido', maxCutRate: 0.35, priority: 2 };
  }
  return { kind: 'variável', maxCutRate: 0.3, priority: 2 };
}

function activeInstallmentBurden(expenses) {
  const groups = new Map();
  for (const e of expenses ?? []) {
    if (!e.installment_current || !e.installment_total) continue;
    if (e.installment_current >= e.installment_total) continue;
    const key = e.installment_group_id
      || `${installmentBaseDescription(e.description)}|${e.installment_total}|${e.credit_card_id ?? e.payment_method}`;
    // Uma parcela/mês por grupo (valores iguais entre linhas).
    if (!groups.has(key)) groups.set(key, Number(e.amount));
  }
  return round2([...groups.values()].reduce((s, n) => s + n, 0));
}

function buildCategoryStats(expenses, categories, windowMonths = 3) {
  const catById = new Map((categories ?? []).map((c) => [c.id, c.name]));
  const now = new Date();
  const windowStart = new Date(now.getFullYear(), now.getMonth() - (windowMonths - 1), 1);

  const variable = (expenses ?? []).filter((e) => {
    if (e.type === 'fixa' && e.is_recurring) return false;
    if (e.installment_current && e.installment_total) return false;
    const d = new Date(`${e.expense_date}T12:00:00`);
    return d >= windowStart;
  });

  const monthsPresent = new Set(variable.map((e) => monthKey(e.expense_date)));
  const divisor = Math.max(1, monthsPresent.size);

  const byCategory = new Map();
  for (const e of variable) {
    const name = e.category_id ? (catById.get(e.category_id) ?? 'Sem categoria') : 'Sem categoria';
    const row = byCategory.get(name) ?? { total: 0, count: 0, methods: new Set() };
    row.total += Number(e.amount);
    row.count += 1;
    row.methods.add(e.payment_method);
    byCategory.set(name, row);
  }

  return [...byCategory.entries()]
    .map(([name, row]) => {
      const meta = classifyCategory(name);
      const monthly = round2(row.total / divisor);
      return {
        category: name,
        monthly_average: monthly,
        launch_count: row.count,
        months_sampled: divisor,
        kind: meta.kind,
        max_cut_rate: meta.maxCutRate,
        priority: meta.priority,
        payment_methods: [...row.methods],
        // Score: quanto “vale a pena” olhar para cortar
        score: round2(monthly * meta.maxCutRate * (4 - meta.priority)),
      };
    })
    .filter((c) => c.monthly_average >= 30)
    .sort((a, b) => b.score - a.score || b.monthly_average - a.monthly_average);
}

/**
 * Monta um plano de cortes que tenta fechar `gapNeeded` (R$/mês).
 * Não corta 40% cego: respeita teto por tipo de categoria e para quando o buraco fecha.
 */
export function buildCutPlan(categoryStats, gapNeeded) {
  const gap = round2(Math.max(0, gapNeeded));
  if (gap <= 0) {
    return {
      gap_needed: 0,
      cut_total: 0,
      remaining_gap: 0,
      closes_gap: true,
      suggestions: [],
      alternatives: [],
    };
  }

  let remaining = gap;
  const suggestions = [];

  for (const cat of categoryStats) {
    if (remaining < 15) break;
    const maxCut = round2(cat.monthly_average * cat.max_cut_rate);
    if (maxCut < 15) continue;

    const cut = round2(Math.min(maxCut, remaining));
    const pct = Math.round((cut / cat.monthly_average) * 100);
    let reason;
    if (cat.kind === 'flexível') {
      reason = `Gasto flexível — reduzir ~${pct}% libera caixa sem mexer no essencial.`;
    } else if (cat.kind === 'essencial') {
      reason = `Essencial: só um ajuste leve (~${pct}%). Prefira outras categorias primeiro.`;
    } else if (cat.kind === 'indefinido') {
      reason = `Sem categoria clara — revise esses lançamentos e classifique para cortar melhor.`;
    } else {
      reason = `Variável com espaço para apertar ~${pct}% neste mês.`;
    }

    if (cat.payment_methods.includes('cartao')) {
      reason += ' Parte está no cartão: evite novas compras até fechar a fatura.';
    }

    suggestions.push({
      category: cat.category,
      monthly_average: cat.monthly_average,
      suggested_cut: cut,
      max_cut: maxCut,
      cut_pct: pct,
      kind: cat.kind,
      impact: cut >= 250 || pct >= 40 ? 'alto' : cut >= 100 ? 'médio' : 'baixo',
      reason,
      closes_of_gap_pct: round2((cut / gap) * 100),
    });
    remaining = round2(remaining - cut);
  }

  const cutTotal = round2(suggestions.reduce((s, c) => s + c.suggested_cut, 0));
  return {
    gap_needed: gap,
    cut_total: cutTotal,
    remaining_gap: round2(Math.max(0, remaining)),
    closes_gap: remaining <= 1,
    suggestions,
    alternatives: [],
  };
}

function buildAlternatives({ gap, surplus, remaining, monthsLeft, cutTotal }) {
  const alts = [];
  if (surplus > 50) {
    const monthsIfOnlySurplus = Math.ceil(remaining / surplus);
    if (monthsIfOnlySurplus > monthsLeft) {
      alts.push({
        type: 'alongar_prazo',
        label: `Alongar para ${monthsIfOnlySurplus} meses`,
        detail: `Guardando só a sobra atual (${round2(surplus)}/mês), a meta fecha em cerca de ${monthsIfOnlySurplus} meses.`,
        months: monthsIfOnlySurplus,
      });
    }
  }

  const surplusAfterCuts = round2(surplus + cutTotal);
  if (surplusAfterCuts > 50 && gap > 0) {
    const monthsWithCuts = Math.ceil(remaining / surplusAfterCuts);
    if (monthsWithCuts > monthsLeft) {
      alts.push({
        type: 'prazo_com_cortes',
        label: `Com os cortes, ${monthsWithCuts} meses`,
        detail: `Sobra estimada ${surplusAfterCuts}/mês → meta em ~${monthsWithCuts} meses.`,
        months: monthsWithCuts,
      });
    }
  }

  if (gap > 0 && monthsLeft > 1) {
    const stretch = monthsLeft + Math.ceil(monthsLeft * 0.5);
    const monthlyThen = round2(remaining / stretch);
    alts.push({
      type: 'reduzir_parcela',
      label: `Guardar ${monthlyThen}/mês em ${stretch} meses`,
      detail: 'Aumentar o prazo reduz o valor mensal necessário.',
      months: stretch,
      monthly: monthlyThen,
    });
  }

  return alts.slice(0, 3);
}

/**
 * Capacidade mensal com base em renda/despesas do usuário.
 */
export function buildBudgetCapacity({ incomes, expenses, categories }) {
  const recurringIncome = round2(
    (incomes ?? []).filter((i) => i.is_recurring).reduce((s, i) => s + Number(i.amount), 0),
  );

  const fixedRecurring = round2(
    (expenses ?? [])
      .filter((e) => e.type === 'fixa' && e.is_recurring)
      .reduce((s, e) => s + Number(e.amount), 0),
  );

  const installmentBurden = activeInstallmentBurden(expenses);
  const categoryStats = buildCategoryStats(expenses, categories, 3);
  const variableAverage = round2(categoryStats.reduce((s, c) => s + c.monthly_average, 0));
  const surplus = round2(recurringIncome - fixedRecurring - installmentBurden - variableAverage);

  // Plano geral só quando o orçamento já está negativo (sem meta).
  const overviewGap = surplus >= 0 ? 0 : Math.abs(surplus);
  const overviewPlan = overviewGap > 0
    ? buildCutPlan(categoryStats, overviewGap)
    : { gap_needed: 0, cut_total: 0, remaining_gap: 0, closes_gap: true, suggestions: [], alternatives: [] };

  return {
    recurring_income: recurringIncome,
    fixed_recurring: fixedRecurring,
    installment_burden: installmentBurden,
    variable_average: variableAverage,
    surplus,
    category_stats: categoryStats,
    // Compatível com UI antiga + plano melhor
    cut_suggestions: overviewPlan.suggestions,
    cut_total: overviewPlan.cut_total,
    surplus_after_cuts: round2(surplus + overviewPlan.cut_total),
    overview_plan: overviewPlan,
  };
}

export function enrichGoal(goal, capacity) {
  const target = Number(goal.target_amount);
  const current = Number(goal.current_amount);
  const remaining = round2(Math.max(0, target - current));
  const monthsLeft = resolveMonthsLeft(goal);
  const suggestedMonthly = remaining === 0 ? 0 : round2(remaining / monthsLeft);
  const plannedMonthly = goal.monthly_contribution != null
    ? Number(goal.monthly_contribution)
    : suggestedMonthly;

  const surplus = capacity.surplus;
  const fits = surplus >= plannedMonthly;
  const gap = round2(Math.max(0, plannedMonthly - surplus));

  const cutPlan = buildCutPlan(capacity.category_stats ?? [], gap);
  cutPlan.alternatives = buildAlternatives({
    gap,
    surplus,
    remaining,
    monthsLeft,
    cutTotal: cutPlan.cut_total,
  });

  const surplusAfterCuts = round2(surplus + cutPlan.cut_total);
  const fitsAfterCuts = surplusAfterCuts >= plannedMonthly;
  const progressPct = target > 0 ? Math.min(100, round2((current / target) * 100)) : 0;

  let statusLabel = 'cabe';
  if (goal.status === 'concluida' || remaining <= 0) statusLabel = 'concluída';
  else if (goal.status === 'pausada') statusLabel = 'pausada';
  else if (!fits && !fitsAfterCuts) statusLabel = 'estoura';
  else if (!fits && fitsAfterCuts) statusLabel = 'apertada';
  else statusLabel = 'cabe';

  return {
    ...goal,
    remaining,
    months_left: monthsLeft,
    suggested_monthly: suggestedMonthly,
    planned_monthly: plannedMonthly,
    progress_pct: progressPct,
    fits,
    fits_after_cuts: fitsAfterCuts,
    gap,
    status_label: statusLabel,
    surplus_after_cuts: surplusAfterCuts,
    cut_plan: cutPlan,
    capacity: {
      ...capacity,
      // Por meta: os cortes relevantes são os do plano dela
      cut_suggestions: cutPlan.suggestions,
      cut_total: cutPlan.cut_total,
      surplus_after_cuts: surplusAfterCuts,
    },
  };
}
