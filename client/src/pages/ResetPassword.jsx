import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../services/api';

export default function ResetPassword() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get('token') || '';
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError('');

    if (password !== confirmPassword) {
      setError('Пароли не совпадают.');
      return;
    }

    setBusy(true);
    try {
      await api.post('/auth/reset-password', { token, password });
      navigate('/login', { replace: true, state: { message: 'Пароль изменён. Войдите с новым паролем.' } });
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Не удалось изменить пароль. Запросите новую ссылку.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-wrap">
      <form className="auth-card" onSubmit={submit}>
        <span className="eyebrow">ПУЛЬС · НОВЫЙ ПАРОЛЬ</span>
        <h1>Восстановление пароля</h1>
        {!token ? (
          <>
            <p>В ссылке отсутствует токен восстановления или ссылка повреждена.</p>
            <div className="auth-switch"><Link to="/forgot-password">Запросить новую ссылку</Link></div>
          </>
        ) : (
          <>
            <p>Придумайте новый пароль длиной не менее 8 символов.</p>
            <label>
              Новый пароль
              <input
                type="password"
                required
                minLength={8}
                maxLength={100}
                autoComplete="new-password"
                value={password}
                onChange={event => setPassword(event.target.value)}
              />
            </label>
            <label>
              Повторите пароль
              <input
                type="password"
                required
                minLength={8}
                maxLength={100}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={event => setConfirmPassword(event.target.value)}
              />
            </label>
            {error && <div className="form-error">{error}</div>}
            <button className="primary-button" disabled={busy}>
              {busy ? 'Сохраняем…' : 'Изменить пароль'}
            </button>
            <div className="auth-switch"><Link to="/login">Вернуться ко входу</Link></div>
          </>
        )}
      </form>
    </main>
  );
}
