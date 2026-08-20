import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { supabase } from '../lib/supabaseClient';
import { useApp } from '../context/AppContext';

export function Login() {
  const { session } = useApp();
  const [mode, setMode] = useState('signin'); // signin | signup
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState(null);

  if (session) return <Navigate to="/pessoal" replace />;

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      if (mode === 'signin') {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      } else {
        const { error } = await supabase.auth.signUp({ email, password });
        if (error) throw error;
        setNotice('Conta criada. Verifique seu e-mail para confirmar o cadastro.');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-page">
      <div className="panel login-card">
        <h1 style={{ fontSize: 28, marginBottom: 4 }}>Caixa</h1>
        <p className="muted" style={{ marginBottom: 20 }}>
          {mode === 'signin' ? 'Entre na sua conta' : 'Crie sua conta'}
        </p>
        <form onSubmit={handleSubmit}>
          <div className="field">
            <label>E-mail</label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
          <div className="field">
            <label>Senha</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={6}
              required
            />
          </div>
          {error && <p className="error-text">{error}</p>}
          {notice && <p className="muted">{notice}</p>}
          <button className="btn accent" style={{ width: '100%' }} disabled={loading} type="submit">
            {mode === 'signin' ? 'Entrar' : 'Cadastrar'}
          </button>
        </form>
        <button
          className="btn secondary"
          style={{ width: '100%', marginTop: 10 }}
          onClick={() => setMode(mode === 'signin' ? 'signup' : 'signin')}
        >
          {mode === 'signin' ? 'Criar uma conta' : 'Já tenho conta'}
        </button>
      </div>
    </div>
  );
}
