const formatter = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

export function formatCurrency(value) {
  return formatter.format(Number(value ?? 0));
}

export function formatDateBR(dateStr) {
  if (!dateStr) return '—';
  const [year, month, day] = String(dateStr).slice(0, 10).split('-');
  if (!year || !month || !day) return dateStr;
  return `${day}/${month}/${year}`;
}

// Elemento de assinatura do brand book: valor em mono com lasca de cor à esquerda.
export function LedgerCell({ label, value, tone = 'ink', negative = false }) {
  return (
    <div className={`ledger-cell ${tone}`}>
      {label && <span className="lbl">{label}</span>}
      {negative ? '− ' : ''}
      {formatCurrency(Math.abs(value))}
    </div>
  );
}
