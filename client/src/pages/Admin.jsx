import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { Activity, Eye, MessageCircle, Newspaper, Search, UserPlus, Users, X, ArrowUpRight, CalendarDays, ExternalLink, Image as ImageIcon } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import UserAvatar from '../components/UserAvatar';

const emptyForm = {
  title: '',
  preview: '',
  content: '',
  categoryId: '',
  tags: '',
  status: 'published'
};

const adminTabs = [['news', 'Новости'], ['create', 'Создать новость'], ['categories', 'Категории'], ['users', 'Пользователи'], ['comments', 'Комментарии']];

const roleLabels = {
  user: 'Пользователь',
  editor: 'Редактор',
  moderator: 'Модератор',
  admin: 'Администратор'
};

export default function Admin() {
  const {
    user
  } = useAuth();
  const isAdmin = user?.role === 'admin';
  const isModerator = user?.role === 'moderator';
  const canManageNews = ['admin', 'editor'].includes(user?.role);
  const canModerateComments = ['admin', 'moderator'].includes(user?.role);
  const [tab, setTab] = useState(() => user?.role === 'moderator' ? 'comments' : 'news');
  const [stats, setStats] = useState({});
  const [news, setNews] = useState([]);
  const [categories, setCategories] = useState([]);
  const [users, setUsers] = useState([]);
  const [comments, setComments] = useState([]);
  const [message, setMessage] = useState('');
  const [search, setSearch] = useState('');
  const [newsStatus, setNewsStatus] = useState('all');
  const [userRole, setUserRole] = useState('all');
  const [commentStatus, setCommentStatus] = useState('all');
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  async function load() {
    const requests = [];
    const slots = {};

    if (canManageNews) {
      slots.news = requests.length;
      requests.push(api.get('/news/admin/all'));
      slots.categories = requests.length;
      requests.push(api.get('/categories'));
    }

    if (isAdmin) {
      slots.stats = requests.length;
      requests.push(api.get('/admin/stats'));
      slots.users = requests.length;
      requests.push(api.get('/users/admin/all'));
    }

    if (canModerateComments) {
      slots.comments = requests.length;
      requests.push(api.get('/comments/admin/all'));
    }

    const results = await Promise.all(requests);

    if (slots.news !== undefined) setNews(results[slots.news].data.items || []);
    if (slots.categories !== undefined) setCategories(results[slots.categories].data.items || []);
    if (slots.stats !== undefined) setStats(results[slots.stats].data);
    if (slots.users !== undefined) setUsers(results[slots.users].data.items || []);
    if (slots.comments !== undefined) setComments(results[slots.comments].data.items || []);
  }

  useEffect(() => {
    if (isModerator) setTab('comments');
  }, [isModerator]);

  useEffect(() => {
    if (user && ['admin', 'editor', 'moderator'].includes(user.role)) {
      load().catch(error => {
        setMessage(error.response?.data?.message || 'Не удалось загрузить данные');
      });
    }
  }, [user]);
  const filteredNews = useMemo(() => {
    const value = search.trim().toLowerCase();
    return news.filter(item => {
      const matchesSearch = !value || [item.title, item.preview, item.categoryId?.name, ...(item.tags || [])].some(field => String(field || '').toLowerCase().includes(value));
      const matchesStatus = newsStatus === 'all' || item.status === newsStatus;
      return matchesSearch && matchesStatus;
    });
  }, [news, search, newsStatus]);
  const filteredUsers = useMemo(() => {
    const value = search.trim().toLowerCase();
    return users.filter(item => {
      const matchesSearch = !value || [item.name, item.email].some(field => String(field || '').toLowerCase().includes(value));
      return matchesSearch && (userRole === 'all' || item.role === userRole);
    });
  }, [users, search, userRole]);
  const filteredComments = useMemo(() => {
    const value = search.trim().toLowerCase();
    return comments.filter(item => {
      const matchesSearch = !value || [item.text, item.userId?.name, item.newsId?.title].some(field => String(field || '').toLowerCase().includes(value));
      return matchesSearch && (commentStatus === 'all' || item.status === commentStatus);
    });
  }, [comments, search, commentStatus]);
  if (!user || !['admin', 'editor', 'moderator'].includes(user.role)) {
    return <Navigate to="/" replace />;
  }
  function changeTab(nextTab) {
    setTab(nextTab);
    setSearch('');
    setMessage('');
  }
  function startEdit(item) {
    setEditingId(item._id);
    setForm({
      title: item.title || '',
      preview: item.preview || '',
      content: item.content || '',
      categoryId: item.categoryId?._id || item.categoryId || '',
      tags: (item.tags || []).join(', '),
      status: item.status || 'draft'
    });
    changeTab('create');
    window.scrollTo({
      top: 0,
      behavior: 'smooth'
    });
  }
  async function saveNews(event) {
    event.preventDefault();
    const formData = new FormData();
    Object.entries(form).forEach(([key, value]) => {
      const preparedValue = key === 'tags' ? value.split(',').map(tag => tag.trim()).filter(Boolean) : value;
      formData.append(key, preparedValue);
    });
    const image = event.target.image.files[0];
    if (image) formData.append('image', image);
    try {
      if (editingId) {
        await api.patch(`/news/${editingId}`, formData);
      } else {
        await api.post('/news', formData);
      }
      setMessage(editingId ? 'Публикация обновлена' : 'Публикация создана');
      setEditingId(null);
      setForm(emptyForm);
      await load();
      setTab('news');
    } catch (error) {
      setMessage(error.response?.data?.message || 'Ошибка сохранения публикации');
    }
  }
  async function removeNews(id) {
    if (!window.confirm('Удалить публикацию?')) return;
    try {
      await api.delete(`/news/${id}`);
      setMessage('Публикация удалена');
      await load();
    } catch (error) {
      setMessage(error.response?.data?.message || 'Не удалось удалить публикацию');
    }
  }
  async function updateUser(id, payload) {
    try {
      await api.patch(`/users/admin/${id}`, payload);
      await load();
    } catch (error) {
      setMessage(error.response?.data?.message || 'Не удалось обновить пользователя');
    }
  }
  async function moderateComment(id, status) {
    try {
      const { data } = await api.patch(`/comments/${id}/moderation`, { status });
      setComments(current => current.map(comment => (
        comment._id === id ? { ...comment, status: data.item.status } : comment
      )));
      setMessage(data.message || 'Статус комментария обновлён');
    } catch (error) {
      setMessage(error.response?.data?.message || 'Не удалось изменить статус комментария');
    }
  }

  async function removeComment(id) {
    if (!window.confirm('Удалить комментарий?')) return;
    try {
      await api.delete(`/comments/${id}`);
      setComments(current => current.filter(comment => comment._id !== id));
      setMessage('Комментарий удалён');
    } catch (error) {
      setMessage(error.response?.data?.message || 'Не удалось удалить комментарий');
    }
  }
  function updateForm(field, value) {
    setForm(current => ({
      ...current,
      [field]: value
    }));
  }
  return <main className="container admin-page">
      <div className="admin-title">
        <div>
          <span className="eyebrow">{isAdmin ? 'УПРАВЛЕНИЕ ПОРТАЛОМ' : isModerator ? 'МОДЕРАЦИЯ' : 'РЕДАКЦИЯ'}</span>
          <h1>{isAdmin ? 'Панель администратора' : isModerator ? 'Панель модератора' : 'Панель редактора'}</h1>
          {!isAdmin && <p>{isModerator ? 'Проверка комментариев, скрытие, восстановление и удаление нарушающих правила сообщений.' : 'Управление публикациями без доступа к пользователям и настройкам.'}</p>}
        </div>
        <button className="secondary-button" onClick={() => load()}>
          Обновить данные
        </button>
      </div>

      {isAdmin && <>
          <div className="stats-grid">
            {[
              ['Пользователи', stats.users, Users],
              ['Публикации', stats.news, Newspaper],
              ['Комментарии', stats.comments, MessageCircle],
              ['Категории', stats.categories, Activity],
              ['Аккаунты сегодня', stats.accountsToday, Users],
              ['Аккаунты за 7 дней', stats.accountsLast7Days, UserPlus],
              ['Просмотры страниц аккаунтов сегодня', stats.pageViewsToday, Eye]
            ].map(([label, value, Icon]) => <div className="stat-card" key={label}>
                <div className="stat-card-label"><span>{label}</span><Icon size={17} /></div>
                <strong>{value ?? '—'}</strong>
              </div>)}
          </div>

          <div className="admin-dashboard-grid">
            <section className="admin-panel daily-activity-panel">
              <div className="admin-panel-heading">
                <div>
                  <span className="eyebrow">ПОСЕЩАЕМОСТЬ</span>
                  <h2>Активность за 7 дней</h2>
                </div>
                <span className="admin-panel-total">{stats.pageViewsToday || 0} просмотров сегодня</span>
              </div>
              <div className="daily-activity-chart">
                {(stats.dailyActivity || []).map(day => {
                  const maxAccounts = Math.max(1, ...(stats.dailyActivity || []).map(item => item.accounts || 0));
                  const height = Math.max(4, (day.accounts / maxAccounts) * 100);
                  return <div className="daily-activity-column" key={day.date} title={`${day.date}: ${day.accounts} аккаунтов, ${day.pageViews} просмотров`}>
                    <strong>{day.accounts}</strong>
                    <div className="daily-activity-track"><span style={{ height: `${height}%` }} /></div>
                    <small>{new Date(`${day.date}T00:00:00`).toLocaleDateString('ru-RU', { weekday: 'short' })}</small>
                  </div>;
                })}
              </div>
              <p className="admin-metric-note">Учитываются уникальные аккаунты за день. Один аккаунт считается один раз независимо от количества устройств и браузеров.</p>
            </section>

            <section className="admin-panel recent-activity-panel">
              <div className="admin-panel-heading">
                <div>
                  <span className="eyebrow">СОБЫТИЯ ПОРТАЛА</span>
                  <h2>Последняя активность</h2>
                </div>
              </div>
              <div className="recent-activity-list">
                {(stats.recentActivity || []).map((item, index) => <div className="recent-activity-item" key={`${item.type}-${item.at}-${index}`}>
                    <span className={`activity-dot activity-dot-${item.type}`} />
                    <div>
                      <strong>{item.title}</strong>
                      <p>{item.detail}</p>
                      <time>{new Date(item.at).toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</time>
                    </div>
                  </div>)}
                {!stats.recentActivity?.length && <p className="admin-empty-note">Пока нет данных об активности.</p>}
              </div>
            </section>
          </div>
        </>}

      <div className="admin-tabs">
        {adminTabs.filter(([key]) => isAdmin || (isModerator ? key === 'comments' : ['news', 'create'].includes(key))).map(([key, label]) => <button className={tab === key ? 'active' : ''} onClick={() => changeTab(key)} key={key}>
              {label}
            </button>)}
      </div>

      {message && <p className="notice">{message}</p>}

      {['news', 'users', 'comments'].includes(tab) && <div className="admin-filters">
          <label className="admin-search">
            <Search size={17} />
            <input value={search} onChange={event => setSearch(event.target.value)} placeholder={tab === 'news' ? 'Поиск по заголовку, категории или тегам' : tab === 'users' ? 'Поиск по имени или электронной почте' : 'Поиск по тексту, автору или новости'} />
            {search && <button onClick={() => setSearch('')} aria-label="Очистить поиск">
                <X size={15} />
              </button>}
          </label>

          {tab === 'news' && <select value={newsStatus} onChange={event => setNewsStatus(event.target.value)}>
              <option value="all">Все статусы</option>
              <option value="published">Опубликованные</option>
              <option value="draft">Черновики</option>
            </select>}

          {tab === 'users' && <select value={userRole} onChange={event => setUserRole(event.target.value)}>
              <option value="all">Все роли</option>
              <option value="user">Пользователи</option>
              <option value="editor">Редакторы</option>
              <option value="moderator">Модераторы</option>
              <option value="admin">Администраторы</option>
            </select>}

          {tab === 'comments' && <select value={commentStatus} onChange={event => setCommentStatus(event.target.value)}>
              <option value="all">Все комментарии</option>
              <option value="visible">Видимые</option>
              <option value="hidden">Скрытые</option>
            </select>}
        </div>}

      {tab === 'news' && canManageNews && <div className="admin-table admin-news-table">
          {filteredNews.map(item => <article className="admin-news-row" key={item._id}>
              <div className="admin-news-image-wrap">
                {item.status === 'published' && item.slug ? (
                  <Link to={`/news/${item.slug}`} className="admin-news-image" title="Открыть статью">
                    {item.image ? <img src={item.image} alt={item.title} /> : <span><ImageIcon size={24} /></span>}
                  </Link>
                ) : (
                  <div className="admin-news-image is-draft">
                    {item.image ? <img src={item.image} alt={item.title} /> : <span><ImageIcon size={24} /></span>}
                  </div>
                )}
              </div>

              <div className="admin-news-main">
                <div className="admin-news-heading">
                  {item.status === 'published' && item.slug ? (
                    <Link className="admin-news-title" to={`/news/${item.slug}`} title="Открыть опубликованную статью">
                      {item.title}
                      <ExternalLink size={14} />
                    </Link>
                  ) : (
                    <strong className="admin-news-title-text">{item.title}</strong>
                  )}
                  <span className={`admin-news-status ${item.status === 'published' ? 'is-published' : 'is-draft'}`}>
                    {item.status === 'published' ? 'Опубликована' : 'Черновик'}
                  </span>
                </div>

                {item.preview && <p className="admin-news-preview-text">{item.preview}</p>}

                <div className="admin-news-meta">
                  {item.authorId?._id ? (
                    <Link className="admin-news-author" to={`/users/${item.authorId._id}`} title="Открыть профиль автора">
                      <UserAvatar user={item.authorId} size="small" />
                      <span>{item.authorId.name || 'Автор'}</span>
                    </Link>
                  ) : (
                    <span className="admin-news-author admin-muted-author">Автор не указан</span>
                  )}
                  <span>{item.categoryId?.name || 'Без категории'}</span>
                  <span>{new Date(item.publishedAt || item.createdAt).toLocaleDateString('ru-RU')}</span>
                  <span><Eye size={13} /> {item.views || 0}</span>
                  <span><MessageCircle size={13} /> {item.commentsCount || 0}</span>
                </div>

                <details className="admin-news-details">
                  <summary>Посмотреть содержание</summary>
                  <div className="admin-news-details-body">
                    {item.tags?.length > 0 && <p><strong>Теги:</strong> {item.tags.join(', ')}</p>}
                    {item.content && <p className="admin-news-content">{item.content}</p>}
                    {item.status === 'published' && item.slug && <Link to={`/news/${item.slug}`} className="admin-inline-link">Перейти к статье <ArrowUpRight size={14} /></Link>}
                  </div>
                </details>
              </div>

              <div className="row-actions admin-news-actions">
                <button className="secondary-button" onClick={() => startEdit(item)}>
                  Изменить
                </button>
                {isAdmin && <button className="danger-button" onClick={() => removeNews(item._id)}>
                    Удалить
                  </button>}
              </div>
            </article>)}
          {!filteredNews.length && <div className="empty-state">Новости не найдены.</div>}
        </div>}

      {tab === 'create' && canManageNews && <form className="editor-form" onSubmit={saveNews}>
          <h2>{editingId ? 'Редактирование новости' : 'Новая публикация'}</h2>

          <label>
            Заголовок
            <input required value={form.title} onChange={event => updateForm('title', event.target.value)} />
          </label>

          <label>
            Краткое описание
            <textarea value={form.preview} onChange={event => updateForm('preview', event.target.value)} />
          </label>

          <label>
            Текст новости
            <textarea required rows="10" value={form.content} onChange={event => updateForm('content', event.target.value)} />
          </label>

          <label>
            Категория
            <select required value={form.categoryId} onChange={event => updateForm('categoryId', event.target.value)}>
              <option value="">Выберите категорию</option>
              {categories.map(category => <option value={category._id} key={category._id}>{category.name}</option>)}
            </select>
          </label>

          <label>
            Теги через запятую
            <input value={form.tags} onChange={event => updateForm('tags', event.target.value)} />
          </label>

          <label>
            Изображение
            <input type="file" name="image" accept="image/jpeg,image/png,image/webp,image/gif" />
          </label>

          <label>
            Статус
            <select value={form.status} onChange={event => updateForm('status', event.target.value)}>
              <option value="published">Опубликована</option>
              <option value="draft">Черновик</option>
            </select>
          </label>

          <div className="row-actions">
            <button className="primary-button">
              {editingId ? 'Сохранить изменения' : 'Опубликовать'}
            </button>
            {editingId && <button type="button" className="secondary-button" onClick={() => {
          setEditingId(null);
          setForm(emptyForm);
        }}>
                Отмена
              </button>}
          </div>
        </form>}

      {tab === 'categories' && isAdmin && <CategoryManager categories={categories} reload={load} />}

      {tab === 'users' && isAdmin && <div className="admin-table admin-users-table">
          {filteredUsers.map(item => <article className="admin-user-row" key={item._id}>
              <Link className="admin-user-profile-link" to={`/users/${item._id}`} title="Открыть профиль пользователя">
                <UserAvatar user={item} size="medium" />
                <span className="admin-user-primary">
                  <strong>{item.name}</strong>
                  <small>{item.email}</small>
                  <span className="admin-user-open-profile">Открыть профиль <ArrowUpRight size={13} /></span>
                </span>
              </Link>

              <div className="admin-user-meta">
                <span className="admin-user-role">{roleLabels[item.role] || item.role}</span>
                <span className={`admin-user-status ${item.status === 'active' ? 'is-active' : 'is-blocked'}`}>
                  {item.status === 'active' ? 'Активен' : 'Заблокирован'}
                </span>
                {item.createdAt && <small><CalendarDays size={13} /> Регистрация: {new Date(item.createdAt).toLocaleDateString('ru-RU')}</small>}
              </div>

              <div className="row-actions admin-user-actions">
                <select
                  value={item.role}
                  disabled={item._id === user._id}
                  title={item._id === user._id ? 'Нельзя менять собственную роль' : 'Изменить роль'}
                  onChange={event => updateUser(item._id, { role: event.target.value })}
                >
                  <option value="user">Пользователь</option>
                  <option value="editor">Редактор</option>
                  <option value="moderator">Модератор</option>
                  <option value="admin">Администратор</option>
                </select>
                <button
                  className="secondary-button"
                  disabled={item._id === user._id && item.status === 'active'}
                  title={item._id === user._id ? 'Нельзя заблокировать собственный аккаунт' : ''}
                  onClick={() => updateUser(item._id, {
                    status: item.status === 'active' ? 'blocked' : 'active'
                  })}
                >
                  {item._id === user._id ? 'Ваш аккаунт' : item.status === 'active' ? 'Заблокировать' : 'Разблокировать'}
                </button>
              </div>
            </article>)}
          {!filteredUsers.length && <div className="empty-state">Пользователи не найдены.</div>}
        </div>}

      {tab === 'comments' && canModerateComments && <div className="admin-table admin-comments-table">
          {filteredComments.map(comment => <article className="admin-comment-row" key={comment._id}>
              <div className="admin-comment-main">
                <div className="admin-comment-meta">
                  {comment.userId?._id ? (
                    <Link className="admin-comment-author" to={`/users/${comment.userId._id}`} title="Открыть профиль пользователя">
                      <UserAvatar user={comment.userId} size="small" />
                      <span>{comment.userId.name || 'Пользователь'}</span>
                    </Link>
                  ) : (
                    <span className="admin-comment-author admin-comment-author-muted">
                      <UserAvatar user={{ name: 'Пользователь' }} size="small" />
                      <span>Пользователь удалён</span>
                    </span>
                  )}
                  <span className={`admin-comment-status ${comment.status === 'hidden' ? 'is-hidden' : 'is-visible'}`}>
                    {comment.status === 'hidden' ? 'Скрыт' : 'Виден'}
                  </span>
                  {comment.createdAt && <time dateTime={comment.createdAt} className="admin-comment-date">
                    {new Date(comment.createdAt).toLocaleString('ru-RU')}
                  </time>}
                </div>

                <div className="admin-comment-article">
                  <span>Статья:</span>
                  {comment.newsId?.slug ? (
                    <Link to={`/news/${comment.newsId.slug}`} title="Открыть статью">
                      <Newspaper size={14} />
                      <span>{comment.newsId.title || 'Открыть публикацию'}</span>
                      <ArrowUpRight size={13} />
                    </Link>
                  ) : (
                    <span className="admin-comment-deleted-news">{comment.newsId?.title || 'Новость удалена'}</span>
                  )}
                </div>

                <p className="admin-comment-text">{comment.text}</p>
              </div>

              <div className="row-actions admin-comment-actions">
                <button
                  className="secondary-button"
                  onClick={() => moderateComment(comment._id, comment.status === 'hidden' ? 'visible' : 'hidden')}
                >
                  {comment.status === 'hidden' ? 'Восстановить' : 'Скрыть'}
                </button>
                <button className="danger-button" onClick={() => removeComment(comment._id)}>
                  Удалить
                </button>
              </div>
            </article>)}
          {!filteredComments.length && <div className="empty-state">Комментарии не найдены.</div>}
        </div>}
    </main>;
}

function CategoryManager({
  categories,
  reload
}) {
  const [name, setName] = useState('');
  async function createCategory(event) {
    event.preventDefault();
    try {
      await api.post('/categories', {
        name
      });
      setName('');
      await reload();
    } catch (error) {
      window.alert(error.response?.data?.message || 'Не удалось создать категорию');
    }
  }
  async function renameCategory(category) {
    const nextName = window.prompt('Новое название категории', category.name);
    if (!nextName?.trim()) return;
    try {
      await api.patch(`/categories/${category._id}`, {
        name: nextName.trim()
      });
      await reload();
    } catch (error) {
      window.alert(error.response?.data?.message || 'Не удалось изменить категорию');
    }
  }
  async function removeCategory(id) {
    if (!window.confirm('Удалить категорию?')) return;
    try {
      await api.delete(`/categories/${id}`);
      await reload();
    } catch (error) {
      window.alert(error.response?.data?.message || 'Не удалось удалить категорию');
    }
  }
  return <div className="category-manager">
      <form onSubmit={createCategory}>
        <input placeholder="Название категории" value={name} onChange={event => setName(event.target.value)} required />
        <button className="primary-button">Добавить</button>
      </form>

      {categories.map(category => <div className="admin-row" key={category._id}>
          <strong>{category.name}</strong>
          <div className="row-actions">
            <button className="secondary-button" onClick={() => renameCategory(category)}>
              Изменить
            </button>
            <button className="danger-button" onClick={() => removeCategory(category._id)}>
              Удалить
            </button>
          </div>
        </div>)}
    </div>;
}
