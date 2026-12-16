import Comment from '../models/Comment.js';
import News from '../models/News.js';
import { cacheDeletePattern } from '../services/cache.js';

export async function listComments(req, res) {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 10));
  const filter = {
    newsId: req.params.newsId,
    ...(['admin', 'moderator'].includes(req.user?.role) ? {} : { status: 'visible' })
  };

  const [items, total] = await Promise.all([
    Comment.find(filter)
      .populate('userId', 'name avatar role')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Comment.countDocuments(filter)
  ]);

  res.json({
    items,
    total,
    page,
    limit,
    pages: Math.max(1, Math.ceil(total / limit))
  });
}

export async function createComment(req, res) {
  const { newsId, text } = req.body;
  const normalizedText = String(text || '').trim();

  if (!normalizedText) {
    return res.status(400).json({ message: 'Комментарий не может быть пустым' });
  }

  if (normalizedText.length > 2000) {
    return res.status(400).json({ message: 'Комментарий не должен превышать 2000 символов' });
  }

  const news = await News.findOne({ _id: newsId, status: 'published' });

  if (!news) {
    return res.status(404).json({ message: 'Новость не найдена' });
  }

  const item = await Comment.create({
    newsId,
    userId: req.user._id,
    text: normalizedText
  });

  await News.updateOne({ _id: newsId }, { $inc: { commentsCount: 1 } });
  await cacheDeletePattern('*');

  res.status(201).json(await item.populate('userId', 'name avatar role'));
}

export async function updateComment(req, res) {
  const text = String(req.body.text || '').trim();

  if (!text) {
    return res.status(400).json({ message: 'Комментарий не может быть пустым' });
  }

  if (text.length > 2000) {
    return res.status(400).json({ message: 'Комментарий не должен превышать 2000 символов' });
  }

  const item = await Comment.findById(req.params.id);

  if (!item) {
    return res.status(404).json({ message: 'Комментарий не найден' });
  }

  const isOwner = String(item.userId) === String(req.user._id);
  const isAdmin = req.user.role === 'admin';

  if (!isOwner && !isAdmin) {
    return res.status(403).json({ message: 'Нельзя редактировать чужой комментарий' });
  }

  if (item.status !== 'visible' && !isAdmin) {
    return res.status(403).json({ message: 'Скрытый комментарий нельзя редактировать' });
  }

  item.text = text;
  await item.save();
  await cacheDeletePattern('*');
  res.json(await item.populate('userId', 'name avatar role'));
}

export async function deleteComment(req, res) {
  const item = await Comment.findById(req.params.id);

  if (!item) {
    return res.status(404).json({ message: 'Комментарий не найден' });
  }

  const isOwner = String(item.userId) === String(req.user._id);
  const canModerate = ['admin', 'moderator'].includes(req.user.role);

  if (!isOwner && !canModerate) {
    return res.status(403).json({ message: 'Нельзя удалить чужой комментарий' });
  }

  await item.deleteOne();

  if (item.status === 'visible') {
    await News.updateOne({
      _id: item.newsId,
      commentsCount: { $gt: 0 }
    }, {
      $inc: { commentsCount: -1 }
    });
  }

  await cacheDeletePattern('*');
  res.json({ message: 'Комментарий удалён' });
}

export async function moderateComment(req, res) {
  const { status } = req.body;

  if (!['visible', 'hidden'].includes(status)) {
    return res.status(400).json({ message: 'Статус должен быть visible или hidden' });
  }

  const item = await Comment.findById(req.params.id);

  if (!item) {
    return res.status(404).json({ message: 'Комментарий не найден' });
  }

  if (item.status !== status) {
    const counterDelta = status === 'hidden' ? -1 : 1;
    item.status = status;
    await item.save();

    await News.updateOne({
      _id: item.newsId,
      ...(counterDelta < 0 ? { commentsCount: { $gt: 0 } } : {})
    }, {
      $inc: { commentsCount: counterDelta }
    });

    await cacheDeletePattern('*');
  }

  res.json({
    message: status === 'hidden' ? 'Комментарий скрыт' : 'Комментарий восстановлен',
    item
  });
}

export async function adminComments(req, res) {
  const items = await Comment.find()
    .populate('userId', 'name avatar role')
    .populate('newsId', 'title slug')
    .sort({ createdAt: -1 })
    .limit(500)
    .lean();

  res.json({ items });
}
