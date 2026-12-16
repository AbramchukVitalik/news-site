import News from '../models/News.js';
import Comment from '../models/Comment.js';
import ReadingHistory from '../models/ReadingHistory.js';
import NewsView from '../models/NewsView.js';
import crypto from 'node:crypto';
import { cacheGet, cacheSet, cacheDelete, cacheDeletePattern } from '../services/cache.js';

const publicationPopulate = [
  { path: 'authorId', select: 'name avatar role' },
  { path: 'categoryId', select: 'name slug' }
];

const slugify = value => value
  .toLowerCase()
  .trim()
  .replace(/[^a-zа-яё0-9]+/gi, '-')
  .replace(/^-|-$/g, '');

function popularityPipeline(filter, limit, skip = 0) {
  return [
    { $match: filter },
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
    { $sort: { popularityScore: -1, publishedAt: -1, _id: -1 } },
    { $skip: skip },
    { $limit: limit }
  ];
}

async function populatePublications(items) {
  return News.populate(items, publicationPopulate);
}

export async function listNews(req, res) {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(30, Math.max(1, Number(req.query.limit) || 9));
  const { q, category, sort = 'new', fromDate, toDate } = req.query;
  const timezoneOffset = Number(req.query.timezoneOffset ?? 0);
  const filter = { status: 'published' };

  const datePattern = /^\d{4}-\d{2}-\d{2}$/;
  const isValidDate = value => {
    if (value === undefined || value === '') return true;
    if (typeof value !== 'string' || !datePattern.test(value)) return false;
    const parsed = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
  };

  if (
    !isValidDate(fromDate) ||
    !isValidDate(toDate) ||
    (fromDate && toDate && fromDate > toDate) ||
    !Number.isInteger(timezoneOffset) ||
    timezoneOffset < -840 ||
    timezoneOffset > 840
  ) {
    return res.status(400).json({ message: 'Укажите корректный диапазон дат.' });
  }

  const localDateStartUtc = value => {
    const [year, month, day] = value.split('-').map(Number);
    return new Date(Date.UTC(year, month - 1, day) + timezoneOffset * 60_000);
  };

  if (fromDate || toDate) {
    const dateRange = {};
    if (fromDate) dateRange.$gte = localDateStartUtc(fromDate);
    if (toDate) {
      const exclusiveEnd = localDateStartUtc(toDate);
      exclusiveEnd.setUTCDate(exclusiveEnd.getUTCDate() + 1);
      dateRange.$lt = exclusiveEnd;
    }

    filter.$and = filter.$and || [];
    filter.$and.push({
      $or: [
        { publishedAt: dateRange },
        {
          $and: [
            { $or: [{ publishedAt: null }, { publishedAt: { $exists: false } }] },
            { createdAt: dateRange }
          ]
        }
      ]
    });
  }

  if (category) {
    const Category = (await import('../models/Category.js')).default;
    const found = await Category.findOne({ slug: category }).select('_id').lean();
    filter.categoryId = found ? found._id : category;
  }

  const searchTerm = String(q || '').trim().slice(0, 100);

  if (searchTerm) {
    const searchWords = searchTerm.split(/\s+/).filter(Boolean).slice(0, 8);
    const escapeRegex = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const expressions = searchWords.map(word => new RegExp(escapeRegex(word), 'i'));
    const Category = (await import('../models/Category.js')).default;
    const matchingCategories = await Category.find({
      $or: expressions.map(expression => ({ name: expression }))
    }).select('_id name').lean();

    filter.$and = [
      ...(filter.$and || []),
      ...expressions.map(expression => {
        const categoryIds = matchingCategories
          .filter(item => expression.test(item.name))
          .map(item => item._id);

        return {
          $or: [
            { title: expression },
            { preview: expression },
            { content: expression },
            { tags: expression },
            ...(categoryIds.length ? [{ categoryId: { $in: categoryIds } }] : [])
          ]
        };
      })
    ];
  }

  const cacheKey = `news:v4:${JSON.stringify({ page, limit, q, category, sort, fromDate, toDate, timezoneOffset })}`;
  const cached = await cacheGet(cacheKey);

  if (cached) {
    return res.json({ ...cached, cached: true });
  }

  const [items, total] = await Promise.all([
    sort === 'popular'
      ? News.aggregate(popularityPipeline(filter, limit, (page - 1) * limit)).then(populatePublications)
      : News.find(filter)
        .populate(publicationPopulate)
        .sort(sort === 'views'
          ? { views: -1, publishedAt: -1, _id: -1 }
          : { publishedAt: -1, createdAt: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
    News.countDocuments(filter)
  ]);

  const result = {
    items,
    total,
    page,
    pages: Math.max(1, Math.ceil(total / limit))
  };

  await cacheSet(cacheKey, result, 90);
  res.json(result);
}

export async function popularNews(req, res) {
  const cacheKey = 'popular:v2';
  const cached = await cacheGet(cacheKey);

  if (cached) {
    return res.json({ items: cached, cached: true });
  }

  const items = await News.aggregate(popularityPipeline({ status: 'published' }, 6));
  const populated = await populatePublications(items);

  await cacheSet(cacheKey, populated, 180);
  res.json({ items: populated, cached: false });
}

export async function discussedNews(req, res) {
  const cacheKey = 'discussed:v1';
  const cached = await cacheGet(cacheKey);

  if (cached) {
    return res.json({ items: cached, cached: true, periodDays: 7 });
  }

  const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const activity = await Comment.aggregate([
    {
      $match: {
        status: 'visible',
        createdAt: { $gte: since }
      }
    },
    {
      $group: {
        _id: '$newsId',
        discussionCount: { $sum: 1 },
        lastCommentAt: { $max: '$createdAt' }
      }
    },
    { $sort: { discussionCount: -1, lastCommentAt: -1 } },
    { $limit: 6 }
  ]);

  if (!activity.length) {
    await cacheSet(cacheKey, [], 60);
    return res.json({ items: [], cached: false, periodDays: 7 });
  }

  const activityByNews = new Map(activity.map(item => [String(item._id), item]));
  const newsItems = await News.find({
    _id: { $in: activity.map(item => item._id) },
    status: 'published'
  }).populate(publicationPopulate).lean();

  const items = newsItems
    .map(item => ({
      ...item,
      discussionCount: activityByNews.get(String(item._id))?.discussionCount || 0,
      lastCommentAt: activityByNews.get(String(item._id))?.lastCommentAt || null
    }))
    .sort((a, b) => b.discussionCount - a.discussionCount || new Date(b.lastCommentAt) - new Date(a.lastCommentAt));

  await cacheSet(cacheKey, items, 60);
  res.json({ items, cached: false, periodDays: 7 });
}

function getViewerHash(req, res) {
  let identity;

  if (req.user?._id) {
    // A signed-in account is the same viewer across devices and browsers.
    identity = `account:${req.user._id}`;
  } else {
    // Anonymous readers are deduplicated by a stable localStorage identifier,
    // with an HttpOnly cookie as fallback for clients without localStorage.
    // Neither identifier is stored directly in the database; only its hash is saved.
    const cookieName = 'pulse_viewer';
    const isValidId = value => typeof value === 'string' && /^[0-9a-f-]{36}$/i.test(value);
    const headerId = req.get('X-Pulse-Viewer');
    const cookieId = req.cookies?.[cookieName];
    const browserId = isValidId(headerId)
      ? headerId
      : isValidId(cookieId)
        ? cookieId
        : crypto.randomUUID();

    if (cookieId !== browserId) {
      res.cookie(cookieName, browserId, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 365 * 24 * 60 * 60 * 1000,
        path: '/'
      });
    }

    identity = `browser:${browserId}`;
  }

  const secret = process.env.VIEW_COUNT_SECRET || process.env.JWT_ACCESS_SECRET || 'pulse-view-count-secret';
  return crypto.createHmac('sha256', secret).update(identity).digest('hex');
}

async function countArticleView(newsId, req, res) {
  const viewerHash = getViewerHash(req, res);
  const dateKey = new Date().toISOString().slice(0, 10);

  try {
    await NewsView.create({
      newsId,
      viewerHash,
      dateKey,
      viewedAt: new Date()
    });

    // Only the first request for this article/viewer/day increments the counter.
    const updated = await News.findByIdAndUpdate(newsId, {
      $inc: { views: 1 }
    }, {
      new: true
    }).select('views').lean();

    await Promise.all([
      cacheDeletePattern('news:*'),
      cacheDelete('popular:v2')
    ]);

    return updated?.views ?? 0;
  } catch (error) {
    if (error?.code !== 11000) throw error;

    // Concurrent duplicate requests (including React StrictMode) are treated
    // as one view. Return the current counter, not a stale pre-increment value.
    const current = await News.findById(newsId).select('views').lean();
    return current?.views ?? 0;
  }
}

export async function getNews(req, res) {
  const news = await News.findOne({
    slug: req.params.slug,
    status: 'published'
  }).populate(publicationPopulate).lean();

  if (!news) {
    return res.status(404).json({ message: 'Новость не найдена' });
  }

  const [views, commentsCount] = await Promise.all([
    countArticleView(news._id, req, res),
    Comment.countDocuments({
      newsId: news._id,
      status: 'visible'
    })
  ]);

  if (req.user) {
    await ReadingHistory.findOneAndUpdate({
      userId: req.user._id,
      newsId: news._id
    }, {
      $set: { viewedAt: new Date() }
    }, {
      upsert: true
    });
  }

  res.json({
    ...news,
    views,
    commentsCount
  });
}

export async function relatedNews(req, res) {
  const current = await News.findOne({
    slug: req.params.slug,
    status: 'published'
  }).select('_id categoryId authorId tags').lean();

  if (!current) {
    return res.status(404).json({ message: 'Новость не найдена' });
  }

  const relevance = [];

  if (current.categoryId) relevance.push({ categoryId: current.categoryId });
  if (current.tags?.length) relevance.push({ tags: { $in: current.tags } });
  if (current.authorId) relevance.push({ authorId: current.authorId });

  if (!relevance.length) {
    return res.json({ items: [] });
  }

  const items = await News.aggregate([
    {
      $match: {
        status: 'published',
        _id: { $ne: current._id },
        $or: relevance
      }
    },
    {
      $addFields: {
        relatedScore: {
          $add: [
            { $cond: [{ $eq: ['$categoryId', current.categoryId] }, 5, 0] },
            {
              $multiply: [
                {
                  $size: {
                    $setIntersection: [
                      { $ifNull: ['$tags', []] },
                      current.tags || []
                    ]
                  }
                },
                2
              ]
            },
            { $cond: [{ $eq: ['$authorId', current.authorId] }, 1, 0] }
          ]
        }
      }
    },
    { $sort: { relatedScore: -1, publishedAt: -1 } },
    { $limit: 4 }
  ]);

  res.json({ items: await populatePublications(items) });
}

export async function adminListNews(req, res) {
  const items = await News.find()
    .populate(publicationPopulate)
    .sort({ createdAt: -1 })
    .lean();

  res.json({ items });
}

export async function createNews(req, res) {
  const body = {
    ...req.body,
    authorId: req.user._id
  };

  if (!body.slug) body.slug = slugify(body.title);
  if (typeof body.tags === 'string') {
    body.tags = body.tags.split(',').map(value => value.trim()).filter(Boolean);
  }
  if (req.file) body.image = `/uploads/${req.file.filename}`;
  if (body.status === 'published' && !body.publishedAt) body.publishedAt = new Date();

  const item = await News.create(body);
  await cacheDeletePattern('*');
  res.status(201).json(item);
}

export async function updateNews(req, res) {
  const body = { ...req.body };

  if (body.title && !body.slug) body.slug = slugify(body.title);
  if (typeof body.tags === 'string') {
    body.tags = body.tags.split(',').map(value => value.trim()).filter(Boolean);
  }
  if (req.file) body.image = `/uploads/${req.file.filename}`;
  if (body.status === 'published') body.publishedAt = body.publishedAt || new Date();

  const item = await News.findByIdAndUpdate(req.params.id, body, {
    new: true,
    runValidators: true
  });

  if (!item) {
    return res.status(404).json({ message: 'Новость не найдена' });
  }

  await cacheDeletePattern('*');
  res.json(item);
}

export async function deleteNews(req, res) {
  const item = await News.findByIdAndDelete(req.params.id);

  if (!item) {
    return res.status(404).json({ message: 'Новость не найдена' });
  }

  await Promise.all([
    Comment.deleteMany({ newsId: item._id }),
    ReadingHistory.deleteMany({ newsId: item._id }),
    NewsView.deleteMany({ newsId: item._id })
  ]);

  await cacheDeletePattern('*');
  res.json({ message: 'Новость удалена' });
}
