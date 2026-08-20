import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';
import { StatusBadge } from '../components/Badge';

export function Clientes() {
  const [clients, setClients] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [error, setError] = useState(null);

  async function load() {
    setClients(await api.get('/clients'));
  }

  useEffect(() => { load(); }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    try {
      await api.post('/clients', { name, contact });
      setName(''); setContact(''); setShowForm(false);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div>
      <div className="app-topline">
        <div className="app-title">Clientes</div>
        <button className="btn" style={{ background: 'var(--indigo)', borderColor: 'var(--indigo)', color: '#fff' }} onClick={() => setShowForm((s) => !s)}>
          + Novo cliente
        </button>
      </div>

      {showForm && (
        <div className="panel">
          <form onSubmit={handleSubmit}>
            <div className="field">
              <label>Nome</label>
              <input value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
            <div className="field">
              <label>Contato</label>
              <input value={contact} onChange={(e) => setContact(e.target.value)} placeholder="E-mail ou telefone" />
            </div>
            {error && <p className="error-text">{error}</p>}
            <button className="btn" type="submit">Salvar cliente</button>
          </form>
        </div>
      )}

      <div className="panel">
        <table className="ledger">
          <tbody>
            {clients.map((c) => {
              const lastJob = c.client_jobs?.[c.client_jobs.length - 1];
              return (
                <tr key={c.id}>
                  <td><Link to={`/empresa/clientes/${c.id}`}>{c.name}</Link></td>
                  <td className="muted">{c.contact}</td>
                  <td>{lastJob && <StatusBadge status={lastJob.status} />}</td>
                </tr>
              );
            })}
            {clients.length === 0 && <tr><td className="muted">Nenhum cliente cadastrado.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
