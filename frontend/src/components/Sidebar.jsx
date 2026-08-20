import { NavLink } from 'react-router-dom';
import { useApp } from '../context/AppContext';

const NAV_PESSOAL = [
  { to: '/pessoal', label: 'Visão geral', end: true },
  { to: '/pessoal/gastos', label: 'Gastos' },
  { to: '/pessoal/renda', label: 'Renda' },
  { to: '/pessoal/cartoes', label: 'Cartões' },
  { to: '/pessoal/previsao', label: 'Previsão' },
  { to: '/pessoal/metas', label: 'Metas' },
  { to: '/pessoal/categorias', label: 'Categorias' },
];

const NAV_EMPRESA = [
  { to: '/empresa', label: 'Visão geral', end: true },
  { to: '/empresa/clientes', label: 'Clientes' },
  { to: '/empresa/gastos', label: 'Gastos de infra' },
  { to: '/empresa/previsao', label: 'Previsão' },
];

export function Sidebar({ open, onClose }) {
  const { context, setContext, signOut } = useApp();
  const items = context === 'pessoal' ? NAV_PESSOAL : NAV_EMPRESA;

  return (
    <aside className={`app-sidebar${open ? ' open' : ''}`}>
      <div className="sidebar-header">
        <div className="app-brand">Caixa</div>
        <button type="button" className="sidebar-close btn secondary" onClick={onClose} aria-label="Fechar menu">
          ✕
        </button>
      </div>
      <div className="ctx-switch">
        <button
          type="button"
          className={context === 'pessoal' ? 'active-p' : ''}
          onClick={() => setContext('pessoal')}
        >
          Pessoal
        </button>
        <button
          type="button"
          className={context === 'empresa' ? 'active-e' : ''}
          onClick={() => setContext('empresa')}
        >
          Empresa
        </button>
      </div>
      <nav onClick={onClose}>
        {items.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) => `nav-item${isActive ? ' on' : ''}`}
          >
            {item.label}
          </NavLink>
        ))}
      </nav>
      <div className="sidebar-footer">
        <button type="button" className="btn secondary sidebar-signout" onClick={signOut}>
          Sair
        </button>
      </div>
    </aside>
  );
}
