import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import { AppShell } from './components/AppShell';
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

export default function App() {
  return (
    <BrowserRouter>
      <AppProvider>
        <Routes>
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
          <Route path="/login" element={<Navigate to="/pessoal" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppProvider>
    </BrowserRouter>
  );
}
