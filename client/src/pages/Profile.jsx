import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { Check, ExternalLink, ImagePlus, KeyRound, Pencil, Trash2, UserRound, X } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import NewsList from '../components/NewsList';

const profileTabs = [
  ['favorites', 'Избранное'],
  ['history', 'История просмотров'],
  ['comments', 'Мои комментарии'],
  ['settings', 'Настройки аккаунта']
];

export default function Profile() {
  const {
    user,
    setUser
  } = useAuth();
  const [tab, setTab] = useState('favorites');
  const [items, setItems] = useState([]);
  const [itemsLoading, setItemsLoading] = useState(false);
  const [name, setName] = useState(user?.name || '');
  const [avatarFile, setAvatarFile] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState(user?.avatar || '');
  const [profileSaving, setProfileSaving] = useState(false);
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [email, setEmail] = useState(user?.email || '');
  const [emailCurrentPassword, setEmailCurrentPassword] = useState('');
  const [emailSaving, setEmailSaving] = useState(false);
  const [password, setPassword] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  });
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editingText, setEditingText] = useState('');

  useEffect(() => {
    setName(user?.name || '');
  }, [user?.name]);

  useEffect(() => {
    setEmail(user?.email || '');
  }, [user?.email]);

  useEffect(() => {
    if (!avatarFile) {
      setAvatarPreview(user?.avatar || '');
      return undefined;
    }
    const previewUrl = URL.createObjectURL(avatarFile);
    setAvatarPreview(previewUrl);
    return () => URL.revokeObjectURL(previewUrl);
  }, [avatarFile, user?.avatar]);

  async function loadItems() {
    if (tab === 'settings') return;
    setItemsLoading(true);
    try {
      const {
        data
      } = await api.get(`/users/me/${tab}`);
      setItems(data.items || []);
    } finally {
      setItemsLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    if (tab === 'settings') {
      setItems([]);
      return undefined;
    }
    setItemsLoading(true);
    api.get(`/users/me/${tab}`).then(({
      data
    }) => {
      if (active) setItems(data.items || []);
    }).catch(() => {
      if (active) setError('Не удалось загрузить данные профиля. Попробуйте ещё раз.');
    }).finally(() => {
      if (active) setItemsLoading(false);
    });
    return () => {
      active = false;
    };
  }, [tab]);

  async function saveProfile(event) {
    event.preventDefault();
    setProfileSaving(true);
    setMessage('');
    setError('');
    try {
      const formData = new FormData();
      formData.append('name', name.trim());
      if (avatarFile) {
        formData.append('avatar', avatarFile);
      }
      const {
        data
      } = await api.patch('/users/me', formData);
      setUser(data.user);
      setAvatarFile(null);
      setMessage('Данные профиля обновлены.');
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Не удалось обновить профиль.');
    } finally {
      setProfileSaving(false);
    }
  }

  async function changePassword(event) {
    event.preventDefault();
    setMessage('');
    setError('');
    if (password.newPassword !== password.confirmPassword) {
      setError('Новый пароль и подтверждение не совпадают.');
      return;
    }
    setPasswordSaving(true);
    try {
      const {
        data
      } = await api.patch('/users/me/password', {
        currentPassword: password.currentPassword,
        newPassword: password.newPassword
      });
      setPassword({
        currentPassword: '',
        newPassword: '',
        confirmPassword: ''
      });
      setMessage(data.message || 'Пароль успешно изменён.');
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Не удалось изменить пароль.');
    } finally {
      setPasswordSaving(false);
    }
  }

  async function changeEmail(event) {
    event.preventDefault();
    setMessage('');
    setError('');
    setEmailSaving(true);

    try {
      const { data } = await api.patch('/users/me/email', {
        email: email.trim(),
        currentPassword: emailCurrentPassword
      });

      setUser(data.user);
      setEmailCurrentPassword('');
      setMessage(data.message || 'Email успешно изменён.');
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Не удалось изменить email.');
    } finally {
      setEmailSaving(false);
    }
  }

  function startEditing(comment) {
    setEditingId(comment._id);
    setEditingText(comment.text);
    setError('');
    setMessage('');
  }

  function cancelEditing() {
    setEditingId(null);
    setEditingText('');
  }

  async function saveComment(commentId) {
    try {
      await api.patch(`/comments/${commentId}`, {
        text: editingText.trim()
      });
      cancelEditing();
      setMessage('Комментарий изменён.');
      setError('');
      await loadItems();
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Не удалось изменить комментарий.');
    }
  }

  async function removeComment(commentId) {
    if (!window.confirm('Удалить этот комментарий?')) return;
    try {
      await api.delete(`/comments/${commentId}`);
      setItems(current => current.filter(comment => comment._id !== commentId));
      setMessage('Комментарий удалён.');
      setError('');
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Не удалось удалить комментарий.');
    }
  }
  const avatar = avatarPreview || user?.avatar;
  const initials = (user?.name || 'П').trim().charAt(0).toUpperCase();
  const profileChanged = name.trim() !== (user?.name || '') || Boolean(avatarFile);

  if (!user) return <Navigate to="/login" replace />;

  return <main className="container profile-page">
      <div className="profile-heading">
        <div>
          <span className="eyebrow">ЛИЧНЫЙ КАБИНЕТ</span>
          <h1>Ваш профиль</h1>
          <p>Управляйте личными данными и сохраняйте важные публикации.</p>
        </div>

        <div className="profile-summary">
          <div className="profile-avatar">
            {avatar ? <img src={avatar} alt={`Фото профиля ${user?.name || ''}`} /> : <span>{initials}</span>}
          </div>
          <div className="profile-summary-copy">
            <strong>{user?.name}</strong>
            <span>{user?.email}</span>
            <small>{user?.role === 'admin' ? 'Администратор' : user?.role === 'editor' ? 'Редактор' : user?.role === 'moderator' ? 'Модератор' : 'Читатель'}</small>
          </div>
        </div>
      </div>

      <section className="profile-edit-card" aria-labelledby="profile-edit-title">
        <div className="profile-section-heading">
          <div>
            <h2 id="profile-edit-title">Информация о пользователе</h2>
            <p>Измените отображаемое имя или фотографию профиля.</p>
          </div>
        </div>

        <form className="profile-edit" onSubmit={saveProfile}>
          <label className="profile-avatar-picker">
            <span className="profile-avatar profile-avatar-large">
              {avatar ? <img src={avatar} alt="Предпросмотр фотографии профиля" /> : <span>{initials}</span>}
            </span>
            <span className="profile-avatar-picker-label">
              <ImagePlus size={17} />
              <strong>Изменить фотографию</strong>
              <small>JPG, PNG или WebP · до 3 МБ</small>
            </span>
            <input type="file" accept="image/jpeg,image/png,image/webp" onChange={event => setAvatarFile(event.target.files?.[0] || null)} />
          </label>

          <label className="profile-name-field">
            Имя пользователя
            <input value={name} onChange={event => setName(event.target.value)} minLength="2" maxLength="60" required />
          </label>

          <button className="primary-button" type="submit" disabled={!profileChanged || profileSaving}>
            {profileSaving ? 'Сохраняем…' : 'Сохранить профиль'}
          </button>
        </form>
      </section>

      {message && <p className="comment-notice profile-feedback">{message}</p>}
      {error && <p className="notice profile-feedback">{error}</p>}

      <div className="tabs profile-tabs" role="tablist" aria-label="Разделы личного кабинета">
        {profileTabs.map(([key, label]) => <button type="button" role="tab" aria-selected={tab === key} className={tab === key ? 'active' : ''} onClick={() => {
        setTab(key);
        setMessage('');
        setError('');
      }} key={key}>
            {label}
          </button>)}
      </div>

      {tab === 'settings' ? <section className="profile-settings">
          <div className="profile-settings-card">
            <div className="profile-section-heading">
              <div>
                <h2>Данные аккаунта</h2>
                <p>Основные сведения и текущий статус учётной записи.</p>
              </div>
              <UserRound size={20} />
            </div>

            <dl className="profile-account-details">
              <div>
                <dt>Электронная почта</dt>
                <dd>{user?.email}</dd>
              </div>
              <div>
                <dt>Роль</dt>
                <dd>{user?.role === 'admin' ? 'Администратор' : user?.role === 'editor' ? 'Редактор' : user?.role === 'moderator' ? 'Модератор' : 'Пользователь'}</dd>
              </div>
              <div>
                <dt>Статус аккаунта</dt>
                <dd>{user?.status === 'blocked' ? 'Заблокирован' : 'Активен'}</dd>
              </div>
            </dl>
            <form className="profile-email-form" onSubmit={changeEmail}>
              <label>
                Новый email
                <input
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={event => setEmail(event.target.value)}
                  required
                />
              </label>
              <label>
                Текущий пароль для подтверждения
                <input
                  type="password"
                  autoComplete="current-password"
                  value={emailCurrentPassword}
                  onChange={event => setEmailCurrentPassword(event.target.value)}
                  required
                />
              </label>
              <button className="primary-button" type="submit" disabled={emailSaving || !email.trim()}>
                {emailSaving ? 'Сохраняем…' : 'Изменить email'}
              </button>
            </form>
          </div>

          <div className="profile-settings-card">
            <div className="profile-section-heading">
              <div>
                <h2>Изменение пароля</h2>
                <p>Для безопасности сначала укажите текущий пароль.</p>
              </div>
              <KeyRound size={20} />
            </div>

            <form className="profile-password-form" onSubmit={changePassword}>
              <label>
                Текущий пароль
                <input type="password" autoComplete="current-password" value={password.currentPassword} onChange={event => setPassword(current => ({
              ...current,
              currentPassword: event.target.value
            }))} required />
              </label>
              <label>
                Новый пароль
                <input type="password" autoComplete="new-password" minLength="8" maxLength="100" value={password.newPassword} onChange={event => setPassword(current => ({
              ...current,
              newPassword: event.target.value
            }))} required />
              </label>
              <label>
                Повторите новый пароль
                <input type="password" autoComplete="new-password" minLength="8" maxLength="100" value={password.confirmPassword} onChange={event => setPassword(current => ({
              ...current,
              confirmPassword: event.target.value
            }))} required />
              </label>
              <button className="primary-button" type="submit" disabled={passwordSaving}>
                {passwordSaving ? 'Обновляем…' : 'Изменить пароль'}
              </button>
            </form>
          </div>
        </section> : itemsLoading ? <div className="loading">Загружаем данные…</div> : tab === 'comments' ? <div className="profile-comments">
          {items.map(comment => {
        const isEditing = editingId === comment._id;
        return <article className="profile-comment" key={comment._id}>
                <div className="profile-comment-heading">
                  <div>
                    <strong>{comment.newsId?.title || 'Новость удалена'}</strong>
                    <time>{new Date(comment.createdAt).toLocaleString('ru-RU')}</time>
                  </div>

                  {comment.newsId?.slug && <Link className="profile-news-link" to={`/news/${comment.newsId.slug}`} title="Перейти к новости">
                      <ExternalLink size={16} />
                      Открыть новость
                    </Link>}
                </div>

                {comment.status === 'hidden' && <span className="profile-comment-hidden">Комментарий скрыт модератором</span>}

                {isEditing ? <div className="comment-edit">
                    <textarea value={editingText} onChange={event => setEditingText(event.target.value)} maxLength={2000} autoFocus />
                    <div className="comment-edit-actions">
                      <button type="button" className="comment-save" onClick={() => saveComment(comment._id)} disabled={!editingText.trim()}>
                        <Check size={15} /> Сохранить
                      </button>
                      <button type="button" className="comment-cancel" onClick={cancelEditing}>
                        <X size={15} /> Отмена
                      </button>
                    </div>
                  </div> : <p className="profile-comment-text">{comment.text}</p>}

                {!isEditing && <div className="profile-comment-actions">
                    {comment.status !== 'hidden' && <button type="button" onClick={() => startEditing(comment)}>
                      <Pencil size={14} /> Изменить
                    </button>}
                    <button type="button" className="comment-delete" onClick={() => removeComment(comment._id)}>
                      <Trash2 size={14} /> Удалить
                    </button>
                  </div>}
              </article>;
      })}

          {!items.length && <div className="empty-state">Вы ещё не оставляли комментариев.</div>}
        </div> : <NewsList items={items} emptyMessage={tab === 'favorites' ? 'В избранном пока нет публикаций.' : 'История прочитанных публикаций пока пуста.'} />}
    </main>;
}
