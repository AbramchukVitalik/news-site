import NewsCard from './NewsCard';

export default function NewsList({
  items = [],
  emptyMessage = 'По вашему запросу ничего не найдено.'
}) {
  if (!items.length) {
    return <div className="empty-state">{emptyMessage}</div>;
  }
  return <div className="news-grid">
      {items.map(news => <NewsCard key={news._id} news={news} />)}
    </div>;
}
