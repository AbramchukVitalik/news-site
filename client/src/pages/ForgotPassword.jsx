import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    setError('');

    try {
      const { data } = await api.post('/auth/forgot-password', { email });
      setMessage(data.message);
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Не удалось отправить запрос. Попробуйте позже.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-wrap">
      <form className="auth-card" onSubmit={submit}>
        <span className="eyebrow">ПУЛЬС · ВОССТАНОВЛЕНИЕ</span>
        <h1>Забыли пароль?</h1>
        <p>Укажите email аккаунта. Мы отправим письмо со ссылкой для создания нового пароля.</p>
        <label>
          Email
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={event => setEmail(event.target.value)}
          />
        </label>
        {error && <div className="form-error">{error}</div>}
        {message && <div className="notice">{message}</div>}
        <button className="primary-button" disabled={busy}>
          {busy ? 'Отправляем…' : 'Отправить письмо'}
        </button>
        <div className="auth-switch"><Link to="/login">Вернуться ко входу</Link></div>
      </form>
    </main>
  );
}
