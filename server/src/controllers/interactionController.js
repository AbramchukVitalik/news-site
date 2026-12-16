import Favorite from '../models/Favorite.js';
import Like from '../models/Like.js';
import News from '../models/News.js';
import { cacheDeletePattern } from '../services/cache.js';

export async function addFavorite(req, res) {
  await Favorite.updateOne({
    userId: req.user._id,
    newsId: req.params.newsId
  }, {
    $setOnInsert: {
      userId: req.user._id,
      newsId: req.params.newsId
    }
  }, {
    upsert: true
  });
  res.json({
    favorited: true
  });
}

export async function removeFavorite(req, res) {
  await Favorite.deleteOne({
    userId: req.user._id,
    newsId: req.params.newsId
  });
  res.json({
    favorited: false
  });
}

export async function setLike(req, res) {
  const type = req.body.type;
  if (!['like', 'dislike', null].includes(type)) return res.status(400).json({
    message: 'Тип реакции должен быть like или dislike'
  });
  const old = await Like.findOne({
    userId: req.user._id,
    newsId: req.params.newsId
  });
  if (old && type) {
    old.type = type;
    await old.save();
  } else if (old && !type) {
    await old.deleteOne();
  } else if (type) {
    await Like.create({
      userId: req.user._id,
      newsId: req.params.newsId,
      type
    });
  }
  const [likesCount, dislikesCount] = await Promise.all([Like.countDocuments({
    newsId: req.params.newsId,
    type: 'like'
  }), Like.countDocuments({
    newsId: req.params.newsId,
    type: 'dislike'
  })]);
  await News.updateOne({
    _id: req.params.newsId
  }, {
    $set: {
      likesCount,
      dislikesCount
    }
  });
  await cacheDeletePattern('*');
  res.json({
    type,
    likesCount,
    dislikesCount
  });
}
