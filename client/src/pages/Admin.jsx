import { useEffect, useMemo, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { Activity, Eye, MessageCircle, Newspaper, Search, UserPlus, Users, X } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';

const emptyForm = {
  title: '',
  preview: '',
  content: '',
  categoryId: '',
  tags: '',
  status: 'published'
};

const adminTabs = [['news', 'Новости'], ['create', 'Создать новость'], ['categories', 'Категории'], ['users', 'Пользователи'], ['comments', 'Комментарии']];

export default function Admin() {
  const {
    user
  } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [tab, setTab] = useState('news');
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
    const requests = [api.get('/news/admin/all'), api.get('/categories')];
    if (isAdmin) {
      requests.push(api.get('/admin/stats'), api.get('/users/admin/all'), api.get('/comments/admin/all'));
    }
    const results = await Promise.all(requests);
    setNews(results[0].data.items || []);
    setCategories(results[1].data.items || []);
    if (isAdmin) {
      setStats(results[2].data);
      setUsers(results[3].data.items || []);
      setComments(results[4].data.items || []);
    }
  }
  useEffect(() => {
    if (user && ['admin', 'editor'].includes(user.role)) {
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
      const matchesSearch = !value || [item.text, item.userId?.name, item.userId?.email, item.newsId?.title].some(field => String(field || '').toLowerCase().includes(value));
      return matchesSearch && (commentStatus === 'all' || item.status === commentStatus);
    });
  }, [comments, search, commentStatus]);
  if (!user || !['admin', 'editor'].includes(user.role)) {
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
          <span className="eyebrow">{isAdmin ? 'УПРАВЛЕНИЕ ПОРТАЛОМ' : 'РЕДАКЦИЯ'}</span>
          <h1>{isAdmin ? 'Панель администратора' : 'Панель редактора'}</h1>
          {!isAdmin && <p>Управление публикациями без доступа к пользователям и настройкам.</p>}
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
        {adminTabs.filter(([key]) => isAdmin || ['news', 'create'].includes(key)).map(([key, label]) => <button className={tab === key ? 'active' : ''} onClick={() => changeTab(key)} key={key}>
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
              <option value="admin">Администраторы</option>
            </select>}

          {tab === 'comments' && <select value={commentStatus} onChange={event => setCommentStatus(event.target.value)}>
              <option value="all">Все комментарии</option>
              <option value="visible">Видимые</option>
              <option value="hidden">Скрытые</option>
            </select>}
        </div>}

      {tab === 'news' && <div className="admin-table">
          {filteredNews.map(item => <div className="admin-row" key={item._id}>
              <div>
                <strong>{item.title}</strong>
                <small>
                  {item.status} · {item.views} просмотров · {item.categoryId?.name || 'Без категории'}
                </small>
              </div>
              <div className="row-actions">
                <button className="secondary-button" onClick={() => startEdit(item)}>
                  Изменить
                </button>
                {isAdmin && <button className="danger-button" onClick={() => removeNews(item._id)}>
                    Удалить
                  </button>}
              </div>
            </div>)}
          {!filteredNews.length && <div className="empty-state">Новости не найдены.</div>}
        </div>}

      {tab === 'create' && <form className="editor-form" onSubmit={saveNews}>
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

      {tab === 'users' && isAdmin && <div className="admin-table">
          {filteredUsers.map(item => <div className="admin-row" key={item._id}>
              <div>
                <strong>{item.name} · {item.email}</strong>
                <small>{item.role} · {item.status}</small>
              </div>
              <div className="row-actions">
                <select
                  value={item.role}
                  disabled={item._id === user._id}
                  title={item._id === user._id ? 'Нельзя менять собственную роль' : 'Изменить роль'}
                  onChange={event => updateUser(item._id, { role: event.target.value })}
                >
                  <option value="user">user</option>
                  <option value="editor">editor</option>
                  <option value="admin">admin</option>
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
            </div>)}
          {!filteredUsers.length && <div className="empty-state">Пользователи не найдены.</div>}
        </div>}

      {tab === 'comments' && isAdmin && <div className="admin-table">
          {filteredComments.map(comment => <div className="admin-row" key={comment._id}>
              <div>
                <strong>{comment.userId?.name || 'Пользователь'} · {comment.newsId?.title || 'Новость удалена'}</strong>
                <small>
                  {comment.status === 'hidden' ? 'Скрыт модератором · ' : 'Виден · '}
                  {comment.text}
                </small>
              </div>
              <div className="row-actions">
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
            </div>)}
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
