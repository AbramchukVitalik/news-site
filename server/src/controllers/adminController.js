import User from '../models/User.js';
import News from '../models/News.js';
import Comment from '../models/Comment.js';
import Category from '../models/Category.js';
import DailyVisit from '../models/DailyVisit.js';

const dateKey = date => date.toISOString().slice(0, 10);

export async function stats(req, res) {
  const now = new Date();
  const todayKey = dateKey(now);
  const sevenDaysAgo = new Date(now);
  sevenDaysAgo.setUTCHours(0, 0, 0, 0);
  sevenDaysAgo.setUTCDate(sevenDaysAgo.getUTCDate() - 6);
  const startKey = dateKey(sevenDaysAgo);

  const [users, news, comments, categories, popular, dailyRows, latestComments, latestNews, latestUsers, latestVisits] = await Promise.all([
    User.countDocuments(),
    News.countDocuments(),
    Comment.countDocuments(),
    Category.countDocuments(),
    News.aggregate([
      { $match: { status: 'published' } },
      {
        $addFields: {
          popularityScore: {
            $add: [
              { $multiply: [{ $ifNull: ['$views', 0] }, 0.2] },
              { $multiply: [{ $ifNull: ['$likesCount', 0] }, 3] },
              { $multiply: [{ $ifNull: ['$commentsCount', 0] }, 2] }
            ]
          }
        }
      },
      { $sort: { popularityScore: -1, publishedAt: -1 } },
      { $limit: 5 },
      { $project: { title: 1, views: 1, likesCount: 1, commentsCount: 1, popularityScore: 1 } }
    ]),
    DailyVisit.aggregate([
      { $match: { dateKey: { $gte: startKey, $lte: todayKey }, userId: { $ne: null } } },
      {
        $group: {
          _id: { dateKey: '$dateKey', userId: '$userId' },
          pageViews: { $sum: '$pageViews' }
        }
      },
      {
        $group: {
          _id: '$_id.dateKey',
          accounts: { $sum: 1 },
          pageViews: { $sum: '$pageViews' }
        }
      },
      { $sort: { _id: 1 } }
    ]),
    Comment.find()
      .populate('userId', 'name avatar')
      .populate('newsId', 'title slug')
      .sort({ updatedAt: -1 })
      .limit(8)
      .lean(),
    News.find()
      .select('title slug status updatedAt publishedAt')
      .sort({ updatedAt: -1 })
      .limit(8)
      .lean(),
    User.find()
      .select('name role avatar createdAt')
      .sort({ createdAt: -1 })
      .limit(8)
      .lean(),
    DailyVisit.find({ userId: { $ne: null } })
      .populate('userId', 'name avatar')
      .sort({ lastVisitedAt: -1 })
      .limit(8)
      .lean()
  ]);

  const [uniqueAccountsLast7Days, activeAccountsToday] = await Promise.all([
    DailyVisit.distinct('userId', {
      dateKey: { $gte: startKey, $lte: todayKey },
      userId: { $ne: null }
    }),
    DailyVisit.distinct('userId', {
      dateKey: todayKey,
      userId: { $ne: null }
    })
  ]);

  const dailyByDate = new Map(dailyRows.map(row => [row._id, row]));
  const dailyActivity = Array.from({ length: 7 }, (_, index) => {
    const day = new Date(sevenDaysAgo);
    day.setUTCDate(day.getUTCDate() + index);
    const key = dateKey(day);
    const row = dailyByDate.get(key);
    return {
      date: key,
      accounts: row?.accounts || 0,
      pageViews: row?.pageViews || 0
    };
  });

  const today = dailyByDate.get(todayKey) || {};
  const activity = [
    ...latestComments.map(item => ({
      type: 'comment',
      title: `${item.userId?.name || 'Пользователь'} оставил комментарий`,
      detail: item.newsId?.title || 'Публикация удалена',
      at: item.updatedAt || item.createdAt
    })),
    ...latestNews.map(item => ({
      type: 'news',
      title: item.status === 'published' ? 'Публикация обновлена' : 'Изменена публикация',
      detail: item.title,
      at: item.updatedAt || item.publishedAt
    })),
    ...latestUsers.map(item => ({
      type: 'user',
      title: 'Новый участник портала',
      detail: item.name,
      at: item.createdAt
    })),
    ...latestVisits.map(item => ({
      type: 'visit',
      title: `${item.userId?.name || 'Аккаунт'} посетил портал`,
      detail: item.lastPath || '/',
      at: item.lastVisitedAt
    }))
  ].filter(item => item.at)
    .sort((a, b) => new Date(b.at) - new Date(a.at))
    .slice(0, 12);

  res.json({
    users,
    news,
    comments,
    categories,
    popular,
    accountsToday: activeAccountsToday.filter(Boolean).length,
    accountsLast7Days: uniqueAccountsLast7Days.filter(Boolean).length,
    pageViewsToday: today.pageViews || 0,
    dailyActivity,
    recentActivity: activity
  });
}
