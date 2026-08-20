import { useState } from 'react';
import { Outlet, Navigate } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { useApp } from '../context/AppContext';

export function AppShell() {
  const { session } = useApp();
  const [menuOpen, setMenuOpen] = useState(false);

  if (session === undefined) return null;
  if (session === null) return <Navigate to="/login" replace />;

  return (
    <div className="app-shell">
      <button
        type="button"
        className="menu-toggle btn secondary"
        aria-label="Abrir menu"
        onClick={() => setMenuOpen(true)}
      >
        ☰ Menu
      </button>
      {menuOpen && (
        <button
          type="button"
          className="sidebar-backdrop"
          aria-label="Fechar menu"
          onClick={() => setMenuOpen(false)}
        />
      )}
      <Sidebar open={menuOpen} onClose={() => setMenuOpen(false)} />
      <div className="app-main">
        <Outlet />
      </div>
    </div>
  );
}
