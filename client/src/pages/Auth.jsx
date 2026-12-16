import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Auth({ mode = 'login' }) {
  const { login, register } = useAuth();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const signup = mode === 'register';
  const successMessage = location.state?.message || '';

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');

    try {
      if (signup) {
        await register(form);
      } else {
        await login(form.email, form.password);
      }
      navigate('/');
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Не удалось выполнить запрос');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-wrap">
      <form className="auth-card" onSubmit={submit}>
        <span className="eyebrow">ПУЛЬС · ЛИЧНЫЙ КАБИНЕТ</span>
        <h1>{signup ? 'Создать аккаунт' : 'С возвращением'}</h1>
        <p>{signup ? 'Присоединяйтесь к сообществу читателей.' : 'Войдите, чтобы комментировать и сохранять публикации.'}</p>

        {successMessage && <div className="notice">{successMessage}</div>}

        {signup && (
          <label>
            Имя
            <input
              required
              minLength={2}
              maxLength={60}
              autoComplete="name"
              value={form.name}
              onChange={event => setForm({ ...form, name: event.target.value })}
            />
          </label>
        )}

        <label>
          Email
          <input
            type="email"
            required
            autoComplete="email"
            value={form.email}
            onChange={event => setForm({ ...form, email: event.target.value })}
          />
        </label>

        <label>
          Пароль
          <input
            type="password"
            required
            minLength={signup ? 8 : undefined}
            autoComplete={signup ? 'new-password' : 'current-password'}
            value={form.password}
            onChange={event => setForm({ ...form, password: event.target.value })}
          />
        </label>

        {!signup && <div className="forgot-password-link"><Link to="/forgot-password">Забыли пароль?</Link></div>}
        {error && <div className="form-error">{error}</div>}

        <button className="primary-button" disabled={busy}>
          {busy ? 'Подождите…' : signup ? 'Зарегистрироваться' : 'Войти'}
        </button>

        <div className="auth-switch">
          {signup ? 'Уже есть аккаунт?' : 'Нет аккаунта?'}{' '}
          <Link to={signup ? '/login' : '/register'}>{signup ? 'Войти' : 'Зарегистрироваться'}</Link>
        </div>
      </form>
    </main>
  );
}
