import { Link } from 'react-router-dom';
import { Eye, Clock3 } from 'lucide-react';

export default function NewsCard({
  news,
  featured = false
}) {
  const category = news.categoryId?.name || 'Новости';
  return <article className={`news-card ${featured ? 'featured' : ''}`}><Link to={`/news/${news.slug}`} className="card-image">{news.image ? <img src={news.image.startsWith('http') ? news.image : `${news.image}`} alt="" /> : <div className="image-placeholder">ПУЛЬС</div>}<span className="category-pill">{category}</span></Link><div className="card-body"><div className="meta"><span>{new Date(news.publishedAt || news.createdAt).toLocaleDateString('ru-RU')}</span><span><Eye size={14} /> {news.views || 0}</span></div><Link to={`/news/${news.slug}`}><h3>{news.title}</h3></Link><p>{news.preview || news.content?.slice(0, 145)}</p><div className="card-footer"><span>{news.authorId?.name || 'Редакция'}</span><Link to={`/news/${news.slug}`}>Читать <span>→</span></Link></div></div></article>;
}
