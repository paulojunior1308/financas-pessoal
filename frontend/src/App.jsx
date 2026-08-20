import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import { AppShell } from './components/AppShell';
import { Login } from './pages/Login';
import { DashboardPessoal } from './pages/DashboardPessoal';
import { Gastos } from './pages/Gastos';
import { Cartoes } from './pages/Cartoes';
import { Categorias } from './pages/Categorias';
import { Renda } from './pages/Renda';
import { Previsao } from './pages/Previsao';
import { Metas } from './pages/Metas';
import { DashboardEmpresa } from './pages/DashboardEmpresa';
import { Clientes } from './pages/Clientes';
import { ClienteDetalhe } from './pages/ClienteDetalhe';
import { supabaseConfigError } from './lib/supabaseClient';

function SetupRequired() {
  return (
    <div style={{ display: 'flex', minHeight: '100vh', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
      <div className="panel" style={{ maxWidth: 520 }}>
        <h1 style={{ fontSize: 24, marginBottom: 8 }}>Configuração pendente</h1>
        <p className="muted" style={{ marginBottom: 16 }}>{supabaseConfigError}</p>
        <ol className="muted" style={{ paddingLeft: 20, lineHeight: 1.6 }}>
          <li>Abra o painel do Supabase → Project Settings → API</li>
          <li>Copie a <strong>anon public</strong> key para <code>frontend/.env</code></li>
          <li>Copie a <strong>service_role</strong> key para <code>backend/.env</code></li>
          <li>Reinicie backend e frontend</li>
        </ol>
      </div>
    </div>
  );
}

export default function App() {
  if (supabaseConfigError) return <SetupRequired />;

  return (
    <BrowserRouter>
      <AppProvider>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route element={<AppShell />}>
            <Route path="/" element={<Navigate to="/pessoal" replace />} />

            <Route path="/pessoal" element={<DashboardPessoal />} />
            <Route path="/pessoal/gastos" element={<Gastos title="Gastos" />} />
            <Route path="/pessoal/renda" element={<Renda />} />
            <Route path="/pessoal/cartoes" element={<Cartoes />} />
            <Route path="/pessoal/previsao" element={<Previsao />} />
            <Route path="/pessoal/metas" element={<Metas />} />
            <Route path="/pessoal/categorias" element={<Categorias />} />

            <Route path="/empresa" element={<DashboardEmpresa />} />
            <Route path="/empresa/clientes" element={<Clientes />} />
            <Route path="/empresa/clientes/:id" element={<ClienteDetalhe />} />
            <Route path="/empresa/gastos" element={<Gastos title="Gastos de infra" />} />
            <Route path="/empresa/previsao" element={<Previsao />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppProvider>
    </BrowserRouter>
  );
}
