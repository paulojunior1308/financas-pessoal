import { formatCurrency } from './LedgerCell';

export function MetricRow({ children }) {
  return <div className="metric-row">{children}</div>;
}

export function Metric({ label, value, color }) {
  return (
    <div className="metric">
      <div className="lbl">{label}</div>
      <div className="val" style={color ? { color } : undefined}>
        {formatCurrency(value)}
      </div>
    </div>
  );
}
