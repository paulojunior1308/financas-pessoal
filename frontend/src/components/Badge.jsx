export function Badge({ tone = 'teal', children }) {
  return <span className={`badge ${tone}`}>{children}</span>;
}

const STATUS_TONE = {
  pago: 'teal',
  ativo: 'teal',
  parcial: 'gold',
  pendente: 'gold',
  vencido: 'rust',
};

export function StatusBadge({ status }) {
  return <Badge tone={STATUS_TONE[status] ?? 'gold'}>{status}</Badge>;
}
