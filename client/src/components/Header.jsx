import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowUpRight, Bookmark, LogOut, Search, UserRound, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';

export default function Header() {
  const {
    user,
    logout
  } = useAuth();
  const [searchParams] = useSearchParams();
  const [query, setQuery] = useState(searchParams.get('q') || '');
  const [suggestions, setSuggestions] = useState([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);
  const searchRef = useRef(null);
  const navigate = useNavigate();
  useEffect(() => {
    setQuery(searchParams.get('q') || '');
  }, [searchParams]);
  useEffect(() => {
    const value = query.trim();
    if (value.length < 2) {
      setSuggestions([]);
      setSearchLoading(false);
      return undefined;
    }
    let active = true;
    const timeout = window.setTimeout(async () => {
      setSearchLoading(true);
      try {
        const {
          data
        } = await api.get('/news', {
          params: {
            q: value,
            page: 1,
            limit: 5,
            sort: 'new'
          }
        });
        if (active) setSuggestions(data.items || []);
      } catch {
        if (active) setSuggestions([]);
      } finally {
        if (active) setSearchLoading(false);
      }
    }, 250);
    return () => {
      active = false;
      window.clearTimeout(timeout);
    };
  }, [query]);
  function submitSearch(event) {
    event.preventDefault();
    const value = query.trim();
    setSearchOpen(false);
    if (value) {
      navigate(`/?q=${encodeURIComponent(value)}`);
    } else {
      navigate('/');
    }
  }
  function openSuggestion(news) {
    setSearchOpen(false);
    navigate(`/news/${news.slug}`);
  }
  return <header className="header">
      <div className="header-inner">
        <Link to="/" className="brand">
          <span className="brand-mark">П</span>
          <span>
            ПУЛЬС<span className="brand-dot">.</span>
            <small>НОВОСТИ СЕГОДНЯ</small>
          </span>
        </Link>

        <nav className="main-nav">
          <NavLink to="/">Главная</NavLink>
          <NavLink to="/category/technology">Технологии</NavLink>
          <NavLink to="/category/economy">Экономика</NavLink>
          <NavLink to="/category/sport">Спорт</NavLink>
          <NavLink to="/category/world">Мир</NavLink>
        </nav>

        <div className="search-wrap" ref={searchRef} onBlur={event => {
        if (!searchRef.current?.contains(event.relatedTarget)) {
          setSearchOpen(false);
        }
      }}>
          <form className="header-search" onSubmit={submitSearch}>
            <Search size={17} />
            <input value={query} onFocus={() => setSearchOpen(true)} onChange={event => {
            setQuery(event.target.value);
            setSearchOpen(true);
          }} onKeyDown={event => {
            if (event.key === 'Escape') setSearchOpen(false);
          }} placeholder="Поиск новостей" aria-label="Поиск новостей" aria-expanded={searchOpen} />
            {query && <button type="button" className="search-clear" onClick={() => {
            setQuery('');
            setSuggestions([]);
            setSearchOpen(true);
          }} aria-label="Очистить поиск">
                <X size={14} />
              </button>}
            <button type="submit" className="search-submit" aria-label="Найти">
              <ArrowUpRight size={16} />
            </button>
          </form>

          {searchOpen && query.trim().length >= 2 && <div className="search-dropdown">
              <div className="search-dropdown-heading">
                <span>РЕЗУЛЬТАТЫ ПОИСКА</span>
                {searchLoading && <span>Ищем…</span>}
              </div>

              {!searchLoading && suggestions.length === 0 && <p className="search-empty">Ничего не найдено. Попробуйте другие слова.</p>}

              {suggestions.map(news => <button type="button" className="search-result" key={news._id} onMouseDown={event => event.preventDefault()} onClick={() => openSuggestion(news)}>
                  <span className="search-result-image">
                    {news.image ? <img src={news.image} alt="" /> : <Search size={16} />}
                  </span>
                  <span className="search-result-copy">
                    <strong>{news.title}</strong>
                    <small>{news.categoryId?.name || 'Новости'}</small>
                  </span>
                  <ArrowUpRight size={15} />
                </button>)}

              <button type="button" className="search-all" onMouseDown={event => event.preventDefault()} onClick={submitSearch}>
                Все результаты <ArrowUpRight size={15} />
              </button>
            </div>}
        </div>

        {user ? <div className="user-menu">
            <Link to="/profile" className="icon-link">
              {user.avatar ? <img className="header-avatar" src={user.avatar} alt="" /> : <UserRound size={18} />}
              <span>{user.name}</span>
            </Link>
            {['admin', 'editor', 'moderator'].includes(user.role) && <Link to="/admin" className="admin-link">
                {user.role === 'admin' ? 'Админ' : user.role === 'moderator' ? 'Модерация' : 'Редакция'}
              </Link>}
            <button className="icon-button" onClick={logout} title="Выйти" aria-label="Выйти">
              <LogOut size={17} />
            </button>
          </div> : <Link className="login-link" to="/login">
            Войти
          </Link>}
      </div>
    </header>;
}
