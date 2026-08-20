import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { useApp } from '../context/AppContext';

export function Categorias() {
  const { context } = useApp();
  const [categories, setCategories] = useState([]);
  const [name, setName] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState('');
  const [error, setError] = useState(null);

  async function load() {
    setCategories(await api.get(`/categories?context=${context}`));
  }

  useEffect(() => { load(); }, [context]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    try {
      await api.post('/categories', { context, name });
      setName('');
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  function startEdit(category) {
    setEditingId(category.id);
    setEditName(category.name);
    setError(null);
  }

  function cancelEdit() {
    setEditingId(null);
    setEditName('');
  }

  async function saveEdit(id) {
    setError(null);
    try {
      await api.patch(`/categories/${id}`, { name: editName });
      cancelEdit();
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDelete(id) {
    await api.del(`/categories/${id}`);
    load();
  }

  return (
    <div>
      <div className="app-topline">
        <div className="app-title">Categorias</div>
      </div>

      <div className="panel">
        <form onSubmit={handleSubmit} className="row-flex">
          <div className="field">
            <label>Nova categoria</label>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex: Mercado" required />
          </div>
          <button className="btn accent" type="submit" style={{ height: 38, marginTop: 20 }}>Adicionar</button>
        </form>
        {error && !editingId && <p className="error-text">{error}</p>}
      </div>

      <div className="panel">
        <table className="ledger">
          <tbody>
            {categories.map((c) => (
              <tr key={c.id}>
                <td>
                  {editingId === c.id ? (
                    <input
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      autoFocus
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') saveEdit(c.id);
                        if (e.key === 'Escape') cancelEdit();
                      }}
                    />
                  ) : (
                    c.name
                  )}
                </td>
                <td style={{ textAlign: 'right' }}>
                  {editingId === c.id ? (
                    <div className="row-actions">
                      <button type="button" className="btn" onClick={() => saveEdit(c.id)}>Salvar</button>
                      <button type="button" className="btn secondary" onClick={cancelEdit}>Cancelar</button>
                    </div>
                  ) : (
                    <div className="row-actions">
                      <button type="button" className="btn secondary" onClick={() => startEdit(c)}>Editar</button>
                      <button type="button" className="btn secondary" onClick={() => handleDelete(c.id)}>Excluir</button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
            {categories.length === 0 && <tr><td className="muted">Nenhuma categoria cadastrada.</td></tr>}
          </tbody>
        </table>
        {error && editingId && <p className="error-text">{error}</p>}
      </div>
    </div>
  );
}
