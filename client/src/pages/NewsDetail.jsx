import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Bookmark, Check, Eye, EyeOff, Pencil, ThumbsDown, ThumbsUp, Trash2, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import NewsList from '../components/NewsList';
import UserAvatar from '../components/UserAvatar';

const initialPagination = {
  page: 1,
  pages: 1,
  total: 0
};

// Use one stable browser identifier across tabs; the server stores only its HMAC hash.
function getViewVisitorId() {
  try {
    const storageKey = 'pulse-view-visitor-id';
    let visitorId = window.localStorage.getItem(storageKey);

    if (!visitorId || !/^[0-9a-f-]{36}$/i.test(visitorId)) {
      visitorId = window.crypto?.randomUUID?.();
      if (!visitorId) return null;
      window.localStorage.setItem(storageKey, visitorId);
    }

    return visitorId;
  } catch {
    return null;
  }
}

// Share the in-flight article request between StrictMode's development remounts.
const pendingNewsRequests = new Map();

function loadNewsOnce(slug) {
  if (!pendingNewsRequests.has(slug)) {
    const visitorId = getViewVisitorId();
    const request = api.get(`/news/${slug}`, {
      headers: visitorId ? { 'X-Pulse-Viewer': visitorId } : {}
    });
    pendingNewsRequests.set(slug, request);
    request.finally(() => {
      if (pendingNewsRequests.get(slug) === request) pendingNewsRequests.delete(slug);
    }).catch(() => {});
  }

  return pendingNewsRequests.get(slug);
}

export default function NewsDetail() {
  const { slug } = useParams();
  const { user } = useAuth();
  const [news, setNews] = useState(null);
  const [comments, setComments] = useState([]);
  const [relatedNews, setRelatedNews] = useState([]);
  const [commentsPagination, setCommentsPagination] = useState(initialPagination);
  const [text, setText] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editingText, setEditingText] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [commentsLoading, setCommentsLoading] = useState(false);

  async function loadComments(newsId, page = 1) {
    setCommentsLoading(true);

    try {
      const { data } = await api.get(`/comments/news/${newsId}`, {
        params: { page, limit: 10 }
      });

      if (page > data.pages && data.pages > 0) {
        return loadComments(newsId, data.pages);
      }

      setComments(data.items || []);
      setCommentsPagination({
        page: data.page || page,
        pages: data.pages || 1,
        total: data.total || 0
      });
    } finally {
      setCommentsLoading(false);
    }
  }

  async function load() {
    const newsResponse = await loadNewsOnce(slug);
    const currentNews = newsResponse.data;

    setNews(currentNews);
    setCommentsPagination(initialPagination);

    const [commentsResponse, relatedResponse] = await Promise.all([
      api.get(`/comments/news/${currentNews._id}`, { params: { page: 1, limit: 10 } }),
      api.get(`/news/${slug}/related`).catch(() => ({ data: { items: [] } }))
    ]);

    setComments(commentsResponse.data.items || []);
    setCommentsPagination({
      page: commentsResponse.data.page || 1,
      pages: commentsResponse.data.pages || 1,
      total: commentsResponse.data.total || 0
    });
    setRelatedNews(relatedResponse.data.items || []);
  }

  useEffect(() => {
    setNews(null);
    setError('');
    setRelatedNews([]);
    load().catch(() => setError('Не удалось загрузить публикацию'));
  }, [slug]);

  async function submitComment(event) {
    event.preventDefault();

    try {
      await api.post('/comments', {
        newsId: news._id,
        text
      });

      setText('');
      setError('');
      await loadComments(news._id, 1);
      setNews(current => ({
        ...current,
        commentsCount: (current.commentsCount || 0) + 1
      }));
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Ошибка добавления комментария');
    }
  }

  async function changeCommentsPage(page) {
    try {
      await loadComments(news._id, page);
      setError('');
    } catch {
      setError('Не удалось загрузить комментарии. Попробуйте ещё раз.');
    }
  }

  function startEditing(comment) {
    setEditingId(comment._id);
    setEditingText(comment.text);
    setError('');
  }

  function cancelEditing() {
    setEditingId(null);
    setEditingText('');
  }

  async function saveComment(commentId) {
    try {
      await api.patch(`/comments/${commentId}`, { text: editingText });
      cancelEditing();
      setNotice('Комментарий изменён');
      setError('');
      await loadComments(news._id, commentsPagination.page);
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Не удалось изменить комментарий');
    }
  }

  async function removeComment(commentId) {
    if (!window.confirm('Удалить этот комментарий?')) return;

    try {
      const removedComment = comments.find(comment => comment._id === commentId);
      await api.delete(`/comments/${commentId}`);
      setNotice('Комментарий удалён');
      setError('');
      await loadComments(news._id, commentsPagination.page);
      if (removedComment?.status !== 'hidden') {
        setNews(current => ({
          ...current,
          commentsCount: Math.max(0, (current.commentsCount || 0) - 1)
        }));
      }
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Не удалось удалить комментарий');
    }
  }

  async function moderateComment(commentId, status) {
    try {
      const { data } = await api.patch(`/comments/${commentId}/moderation`, { status });
      setComments(current => current.map(comment => (
        comment._id === commentId
          ? { ...comment, status: data.item.status }
          : comment
      )));
      setNotice(data.message || 'Статус комментария обновлён');
      setError('');
      await loadComments(news._id, commentsPagination.page);
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Не удалось изменить статус комментария');
    }
  }

  async function favorite() {
    try {
      await api.put(`/interactions/${news._id}/favorite`);
      setNotice('Добавлено в избранное');
      setError('');
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Не удалось добавить в избранное');
    }
  }

  async function react(type) {
    try {
      const { data } = await api.put(`/interactions/${news._id}/like`, { type });

      setNews(current => ({
        ...current,
        likesCount: data.likesCount,
        dislikesCount: data.dislikesCount
      }));
      setError('');
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Ошибка реакции');
    }
  }

  if (!news) {
    return (
      <main className="container detail-container">
        {error || 'Загрузка публикации…'}
      </main>
    );
  }

  const author = news.authorId;

  return (
    <main className="container detail-container">
      <Link to="/" className="back-link">
        ← Все новости
      </Link>

      <div className="article-layout">
        <article className="article">
          <div className="article-kicker">
            {news.categoryId?.name || 'Новости'} ·{' '}
            {new Date(news.publishedAt || news.createdAt).toLocaleDateString('ru-RU')}
          </div>

          <h1>{news.title}</h1>
          <p className="article-preview">{news.preview}</p>

          <div className="article-meta">
            <span className="article-author">
              Автор:{' '}
              {author?._id ? (
                <Link className="article-author-link" to={`/users/${author._id}`}>
                  <UserAvatar user={author} size="small" />
                  <span>{author.name || 'Автор публикации'}</span>
                </Link>
              ) : (
                <span className="article-author-link">
                  <UserAvatar user={author} size="small" />
                  <span>{author?.name || 'Редакция'}</span>
                </span>
              )}
            </span>
            <span>
              <Eye size={15} /> {news.views}
            </span>
          </div>

          {news.image && <img className="article-cover" src={news.image} alt="" />}

          <div className="article-content">
            {news.content.split(/\r?\n+/).map((paragraph, index) => (
              <p key={index}>{paragraph}</p>
            ))}
          </div>

          {relatedNews.length > 0 && (
            <section className="related-section">
              <div className="section-heading">
                <div>
                  <span className="eyebrow">ПО ТЕМЕ</span>
                  <h2>Похожие публикации</h2>
                </div>
              </div>
              <NewsList items={relatedNews} />
            </section>
          )}

          <div className="article-actions">
            <button onClick={() => react('like')}>
              <ThumbsUp size={17} /> {news.likesCount || 0}
            </button>
            <button onClick={() => react('dislike')}>
              <ThumbsDown size={17} /> {news.dislikesCount || 0}
            </button>
            {user && (
              <button onClick={favorite}>
                <Bookmark size={17} /> В избранное
              </button>
            )}
          </div>

          {error && <p className="notice">{error}</p>}
          {notice && <p className="comment-notice">{notice}</p>}

          <section className="comments">
            <h2>Комментарии ({commentsPagination.total})</h2>

            {user ? (
              <form onSubmit={submitComment}>
                <textarea
                  value={text}
                  onChange={event => setText(event.target.value)}
                  placeholder="Поделитесь мнением…"
                  required
                  maxLength={2000}
                />
                <button className="primary-button" disabled={!text.trim()}>
                  Отправить комментарий
                </button>
              </form>
            ) : (
              <p>
                Чтобы оставить комментарий, <Link to="/login">войдите</Link>.
              </p>
            )}

            <div className="comments-list">
              {comments.map(comment => {
                const isOwner = user?._id === comment.userId?._id;
                const canModerate = ['admin', 'moderator'].includes(user?.role);
                const canManage = isOwner || user?.role === 'admin';
                const canDelete = canManage || canModerate;
                const isEditing = editingId === comment._id;
                const commenter = comment.userId;

                return (
                  <article className={`comment ${comment.status === 'hidden' ? 'comment-hidden' : ''}`} key={comment._id}>
                    <div className="comment-heading">
                      <div className="comment-user-info">
                        {commenter?._id ? (
                          <Link className="comment-user-link" to={`/users/${commenter._id}`}>
                            <UserAvatar user={commenter} size="small" />
                            <span>{commenter.name || 'Пользователь'}</span>
                          </Link>
                        ) : (
                          <strong className="comment-user-link">
                            <UserAvatar user={commenter} size="small" />
                            <span>{commenter?.name || 'Пользователь'}</span>
                          </strong>
                        )}
                        <time>
                          {new Date(comment.createdAt).toLocaleString('ru-RU')}
                          {comment.updatedAt !== comment.createdAt && ' · изменён'}
                        </time>
                        {comment.status === 'hidden' && <span className="comment-hidden-label">Скрыт модератором</span>}
                      </div>

                      {(canManage || canModerate) && !isEditing && (
                        <div className="comment-tools">
                          {canModerate && (
                            <button
                              className="comment-icon-button"
                              onClick={() => moderateComment(comment._id, comment.status === 'hidden' ? 'visible' : 'hidden')}
                              title={comment.status === 'hidden' ? 'Восстановить комментарий' : 'Скрыть комментарий'}
                              aria-label={comment.status === 'hidden' ? 'Восстановить комментарий' : 'Скрыть комментарий'}
                            >
                              {comment.status === 'hidden' ? <Eye size={16} /> : <EyeOff size={16} />}
                            </button>
                          )}
                          {canManage && (
                            <button
                                className="comment-icon-button"
                                onClick={() => startEditing(comment)}
                                title="Редактировать комментарий"
                                aria-label="Редактировать комментарий"
                              >
                                <Pencil size={16} />
                              </button>
                          )}
                          {canDelete && (
                              <button
                                className="comment-icon-button comment-delete"
                                onClick={() => removeComment(comment._id)}
                                title="Удалить комментарий"
                                aria-label="Удалить комментарий"
                              >
                                <Trash2 size={16} />
                              </button>
                          )}
                        </div>
                      )}
                    </div>

                    {isEditing ? (
                      <div className="comment-edit">
                        <textarea
                          value={editingText}
                          onChange={event => setEditingText(event.target.value)}
                          maxLength={2000}
                          autoFocus
                        />
                        <div className="comment-edit-actions">
                          <button
                            className="comment-save"
                            onClick={() => saveComment(comment._id)}
                            disabled={!editingText.trim()}
                          >
                            <Check size={15} /> Сохранить
                          </button>
                          <button className="comment-cancel" onClick={cancelEditing}>
                            <X size={15} /> Отмена
                          </button>
                        </div>
                      </div>
                    ) : (
                      <p>{comment.text}</p>
                    )}
                  </article>
                );
              })}

              {!comments.length && !commentsLoading && (
                <p className="comments-empty">
                  Пока нет комментариев. Будьте первым!
                </p>
              )}

              {commentsLoading && <p className="comments-empty">Загружаем комментарии…</p>}
            </div>

            {commentsPagination.pages > 1 && (
              <nav className="comment-pagination" aria-label="Страницы комментариев">
                <button
                  type="button"
                  disabled={commentsPagination.page <= 1 || commentsLoading}
                  onClick={() => changeCommentsPage(commentsPagination.page - 1)}
                >
                  ← Назад
                </button>
                <span>
                  Страница {commentsPagination.page} из {commentsPagination.pages}
                </span>
                <button
                  type="button"
                  disabled={commentsPagination.page >= commentsPagination.pages || commentsLoading}
                  onClick={() => changeCommentsPage(commentsPagination.page + 1)}
                >
                  Вперёд →
                </button>
              </nav>
            )}
          </section>
        </article>

        <aside className="article-aside">
          <div className="aside-card">
            <span className="eyebrow">ПУЛЬС РЕДАКЦИИ</span>
            <h3>Читайте внимательно. Думайте самостоятельно.</h3>
            <p>Мы собираем важное, чтобы вы видели полную картину.</p>
          </div>
        </aside>
      </div>
    </main>
  );
}
