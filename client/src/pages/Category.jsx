import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../services/api';
import NewsDateFilter from '../components/NewsDateFilter';
import NewsList from '../components/NewsList';

export default function Category() {
  const { slug } = useParams();
  const [items, setItems] = useState([]);
  const [name, setName] = useState(slug);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);

    Promise.all([
      api.get('/categories'),
      api.get('/news', {
        params: {
          category: slug,
          fromDate: fromDate || undefined,
          toDate: toDate || undefined,
          timezoneOffset: new Date().getTimezoneOffset(),
          limit: 30
        }
      })
    ])
      .then(([categories, news]) => {
        if (!active) return;
        const category = categories.data.items.find(item => item.slug === slug);
        setName(category?.name || slug);
        setItems(news.data.items || []);
      })
      .catch(() => {
        if (active) setItems([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug, fromDate, toDate]);

  return (
    <main className="container category-page">
      <span className="eyebrow">РУБРИКА</span>
      <h1>{name}</h1>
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
      {loading ? <div className="loading">Загружаем новости…</div> : <NewsList items={items} />}
    </main>
  );
}
