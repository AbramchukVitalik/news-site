import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowUpRight, ArrowRight, Flame, Radio } from 'lucide-react';
import { api } from '../services/api';
import NewsCard from '../components/NewsCard';
import NewsList from '../components/NewsList';
import NewsDateFilter from '../components/NewsDateFilter';

function imageUrl(value) {
  if (!value) return '';
  return value.startsWith('http') ? value : value;
}

export default function Home() {
  const [params] = useSearchParams();
  const query = params.get('q') || '';
  const [data, setData] = useState({
    items: [],
    pages: 1,
    total: 0
  });
  const [popular, setPopular] = useState([]);
  const [latestNews, setLatestNews] = useState([]);
  const [discussed, setDiscussed] = useState([]);
  const [categories, setCategories] = useState([]);
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState('new');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [loading, setLoading] = useState(true);
  useEffect(() => setPage(1), [query, sort, fromDate, toDate]);
  useEffect(() => {
    let active = true;
    setLoading(true);
    api.get('/news', {
      params: {
        q: query,
        page,
        sort,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
        timezoneOffset: new Date().getTimezoneOffset(),
        limit: 12
      }
    }).then(({
      data: result
    }) => active && setData(result)).catch(() => active && setData({
      items: [],
      pages: 1,
      total: 0
    })).finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [query, page, sort, fromDate, toDate]);
  useEffect(() => {
    api.get('/news/popular').then(({
      data: result
    }) => setPopular(result.items || [])).catch(() => {});
    api.get('/news', { params: { sort: 'new', page: 1, limit: 1 } })
      .then(({ data: result }) => setLatestNews(result.items || []))
      .catch(() => {});
    api.get('/news/discussed').then(({
      data: result
    }) => setDiscussed(result.items || [])).catch(() => {});
    api.get('/categories').then(({
      data: result
    }) => setCategories(result.items || [])).catch(() => {});
  }, []);
  const featured = latestNews[0] || (!query && sort === 'new' ? data.items[0] : null);
  const sideStories = discussed.slice(0, 3);
  const tickerItems = data.items.slice(0, 5);
  return <>
      <main className="home-shell">
        <section className="home-intro">
          <div className="intro-topline">
            <span className="eyebrow"><Radio size={13} /> НЕЗАВИСИМАЯ НОВОСТНАЯ ЛЕНТА</span>
            <span className="edition-label">Выпуск · {new Date().toLocaleDateString('ru-RU', {
              day: 'numeric',
              month: 'long',
              year: 'numeric'
            })}</span>
          </div>
          <h1>Новости, которые<br /><span>двигают мир.</span></h1>
          <p>Главные события, важные идеи и истории, которые помогают увидеть больше.</p>
          <div className="intro-categories">
            {categories.slice(0, 7).map(category => <Link key={category._id} to={`/category/${category.slug}`}>{category.name}</Link>)}
          </div>
        </section>

        {featured && <section className="lead-layout" aria-label="Главная новость">
            <article className="lead-story">
              <Link to={`/news/${featured.slug}`} className="lead-image">
                {featured.image ? <img src={imageUrl(featured.image)} alt="" /> : <div className="image-placeholder">ПУЛЬС</div>}
                <span className="lead-image-shade" />
                <span className="lead-category">{featured.categoryId?.name || 'Главное'}</span>
                <span className="lead-open"><ArrowUpRight size={27} /></span>
              </Link>
              <div className="lead-copy">
                <div className="story-meta">{new Date(featured.publishedAt || featured.createdAt).toLocaleDateString('ru-RU')} <span>·</span> {featured.authorId?.name || 'Редакция'}</div>
                <Link to={`/news/${featured.slug}`}><h2>{featured.title}</h2></Link>
                <p>{featured.preview || featured.content?.slice(0, 190)}</p>
                <Link className="text-link" to={`/news/${featured.slug}`}>Читать материал <ArrowRight size={16} /></Link>
              </div>
            </article>

            <aside className="lead-sidebar">
              <div className="sidebar-heading" title="Рейтинг по числу видимых комментариев за последние 7 дней"><span>СЕЙЧАС ОБСУЖДАЮТ</span><Flame size={16} /></div>
              {sideStories.map((news, index) => <article className="side-story" key={news._id}>
                  <Link to={`/news/${news.slug}`} className="side-thumb">
                    {news.image ? <img src={imageUrl(news.image)} alt="" /> : <div className="image-placeholder">П</div>}
                  </Link>
                  <div>
                    <span className="side-number">0{index + 1} / {news.categoryId?.name || 'Новости'}</span>
                    <Link to={`/news/${news.slug}`}><h3>{news.title}</h3></Link>
                    <span className="side-date">{news.discussionCount} {news.discussionCount === 1 ? 'комментарий' : news.discussionCount > 1 && news.discussionCount < 5 ? 'комментария' : 'комментариев'} за 7 дней</span>
                  </div>
                </article>)}
              {!sideStories.length && <p className="sidebar-empty">За последние 7 дней новых обсуждений пока нет.</p>}
              <a href="#latest" className="sidebar-more">Все новости <ArrowUpRight size={15} /></a>
            </aside>
          </section>}

        <section className="ticker" aria-label="Лента новостей">
          <span className="ticker-label">В КУРСЕ</span>
          <div className="ticker-track">
            {tickerItems.map((item, index) => <span key={item._id}><Link to={`/news/${item.slug}`}>{item.title}</Link>{index < tickerItems.length - 1 && <i />}</span>)}
            {!tickerItems.length && <span>Самое важное — в нашей новостной ленте.</span>}
          </div>
        </section>

        <section className="latest-section" id="latest">
          <div className="section-heading editorial-heading">
            <div>
              <span className="eyebrow">НЕ ПРОПУСТИТЕ</span>
              <h2>{query ? `Поиск: ${query}` : 'Последние новости'}</h2>
              <p>{data.total} материалов в ленте</p>
            </div>
            <label className="sort-control">Сортировка
              <select value={sort} onChange={event => setSort(event.target.value)}>
                <option value="new">Сначала новые</option>
                <option value="popular">По популярности</option>
                <option value="views">По просмотрам</option>
              </select>
              <small>Популярность учитывает просмотры, лайки и комментарии.</small>
            </label>
          </div>
          <NewsDateFilter
            fromDate={fromDate}
            toDate={toDate}
            onFromDateChange={setFromDate}
            onToDateChange={setToDate}
            onClear={() => {
              setFromDate('');
              setToDate('');
            }}
          />
          {loading ? <div className="loading">Загружаем новости…</div> : <NewsList items={data.items} />}
          <div className="pagination">
            <button disabled={page <= 1} onClick={() => setPage(current => current - 1)}>← Назад</button>
            <span>Страница {page} из {Math.max(1, data.pages)}</span>
            <button disabled={page >= data.pages} onClick={() => setPage(current => current + 1)}>Вперёд →</button>
          </div>
        </section>

        {popular.length > 0 && <section className="popular-band">
            <div className="popular-band-heading">
              <div><span className="eyebrow">ПОПУЛЯРНОЕ</span><h2>Самые популярные материалы</h2></div>
              <a href="#latest">Больше материалов <ArrowUpRight size={16} /></a>
            </div>
            <div className="popular-grid">
              {popular.slice(0, 3).map((news, index) => <NewsCard key={news._id} news={news} featured={index === 0} />)}
            </div>
          </section>}
      </main>
    </>;
}
