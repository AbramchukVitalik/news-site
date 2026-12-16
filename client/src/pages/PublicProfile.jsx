import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CalendarDays, MessageCircle, Newspaper, UserRound } from 'lucide-react';
import { api } from '../services/api';
import NewsList from '../components/NewsList';
import { useAuth } from '../context/AuthContext';

function roleLabel(role) {
  if (role === 'admin') return 'Администратор';
  if (role === 'editor') return 'Редактор';
  if (role === 'moderator') return 'Модератор';
  return 'Пользователь';
}

export default function PublicProfile() {
  const { id } = useParams();
  const { user: currentUser } = useAuth();
  const isAdmin = currentUser?.role === 'admin';
  const [profile, setProfile] = useState(null);
  const [recentNews, setRecentNews] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    setProfile(null);
    setError('');

    api.get(isAdmin ? `/users/admin/${id}` : `/users/${id}`)
      .then(({ data }) => {
        if (!active) return;
        setProfile(data.user);
        setRecentNews(data.recentNews || []);
      })
      .catch(requestError => {
        if (active) {
          setError(requestError.response?.data?.message || 'Не удалось загрузить профиль');
        }
      });

    return () => {
      active = false;
    };
  }, [id, isAdmin]);

  if (error) {
    return (
      <main className="container public-profile-page">
        <p className="notice">{error}</p>
        <Link className="back-link" to="/">← На главную</Link>
      </main>
    );
  }

  if (!profile) {
    return <main className="container public-profile-page">Загружаем профиль…</main>;
  }

  const initials = (profile.name || 'П').trim().charAt(0).toUpperCase();

  return (
    <main className="container public-profile-page">
      <div className="public-profile-navigation">
        <Link className="back-link" to="/">← Все новости</Link>
        {isAdmin && <Link className="back-link" to="/admin">← Панель администратора</Link>}
      </div>

      <section className="public-profile-card">
        <div className="public-profile-avatar">
          {profile.avatar ? (
            <img src={profile.avatar} alt={`Фото профиля ${profile.name}`} />
          ) : (
            <span>{initials}</span>
          )}
        </div>
        <div className="public-profile-info">
          <span className="eyebrow">ПРОФИЛЬ УЧАСТНИКА</span>
          <h1>{profile.name}</h1>
          <p>{roleLabel(profile.role)}</p>
          {isAdmin && <div className="admin-profile-extra">
            {profile.email && <span>Email: {profile.email}</span>}
            {profile.status && <span className={`admin-user-status ${profile.status === 'active' ? 'is-active' : 'is-blocked'}`}>{profile.status === 'active' ? 'Аккаунт активен' : 'Аккаунт заблокирован'}</span>}
          </div>}
          <span className="public-profile-date">
            <CalendarDays size={15} />
            На портале с {new Date(profile.createdAt).toLocaleDateString('ru-RU')}
          </span>
        </div>
      </section>

      <section className="public-profile-stats" aria-label="Активность пользователя">
        <div>
          <Newspaper size={19} />
          <strong>{profile.publishedNewsCount}</strong>
          <span>Публикаций</span>
        </div>
        <div>
          <MessageCircle size={19} />
          <strong>{isAdmin ? (profile.totalCommentsCount ?? profile.visibleCommentsCount) : profile.visibleCommentsCount}</strong>
          <span>{isAdmin ? 'Всего комментариев' : 'Комментариев'}</span>
        </div>
        <div>
          <UserRound size={19} />
          <strong>{roleLabel(profile.role)}</strong>
          <span>Роль на портале</span>
        </div>
      </section>

      <section className="public-profile-publications">
        <div className="section-heading">
          <div>
            <span className="eyebrow">АВТОРСКИЕ МАТЕРИАЛЫ</span>
            <h2>Последние публикации</h2>
          </div>
        </div>
        <NewsList
          items={recentNews}
          emptyMessage="У пользователя пока нет опубликованных материалов."
        />
      </section>
    </main>
  );
}
