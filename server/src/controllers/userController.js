import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import User from '../models/User.js';
import News from '../models/News.js';
import Favorite from '../models/Favorite.js';
import ReadingHistory from '../models/ReadingHistory.js';
import Comment from '../models/Comment.js';
import { hashToken, refreshToken } from '../services/tokens.js';

const cookieOptions = {
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
  path: '/api/auth'
};

function serializeUser(user) {
  return {
    _id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    avatar: user.avatar,
    status: user.status
  };
}

export async function me(req, res) {
  res.json({ user: serializeUser(req.user) });
}

export async function updateMe(req, res) {
  const updates = {};

  if (req.body.name !== undefined) {
    const name = String(req.body.name).trim();

    if (name.length < 2 || name.length > 60) {
      return res.status(400).json({
        message: 'Имя должно содержать от 2 до 60 символов'
      });
    }

    updates.name = name;
  }

  if (req.file) {
    updates.avatar = `/uploads/${req.file.filename}`;
  }

  if (!Object.keys(updates).length) {
    return res.status(400).json({ message: 'Нет данных для обновления' });
  }

  const user = await User.findByIdAndUpdate(req.user._id, updates, {
    new: true,
    runValidators: true
  });

  res.json({ user: serializeUser(user) });
}

export async function updateMyEmail(req, res) {
  const email = String(req.body.email || '').trim().toLowerCase();
  const currentPassword = String(req.body.currentPassword || '');

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ message: 'Укажите корректный email' });
  }

  if (!currentPassword) {
    return res.status(400).json({ message: 'Для смены email укажите текущий пароль' });
  }

  const user = await User.findById(req.user._id).select('+passwordHash');

  if (!user || !(await bcrypt.compare(currentPassword, user.passwordHash))) {
    return res.status(400).json({ message: 'Текущий пароль указан неверно' });
  }

  if (user.email === email) {
    return res.json({
      message: 'Этот адрес уже используется вашим аккаунтом',
      user: serializeUser(user)
    });
  }

  const existingUser = await User.findOne({ email }).select('_id');

  if (existingUser) {
    return res.status(409).json({ message: 'Пользователь с таким email уже существует' });
  }

  user.email = email;

  try {
    await user.save();
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: 'Пользователь с таким email уже существует' });
    }

    throw error;
  }

  res.json({
    message: 'Email успешно изменён',
    user: serializeUser(user)
  });
}

export async function updateMyPassword(req, res) {
  const user = await User.findById(req.user._id).select('+passwordHash');

  if (!user || !(await bcrypt.compare(req.body.currentPassword, user.passwordHash))) {
    return res.status(400).json({ message: 'Текущий пароль указан неверно' });
  }

  user.passwordHash = await bcrypt.hash(req.body.newPassword, 12);
  const nextRefreshToken = refreshToken(user);
  user.refreshTokenHash = hashToken(nextRefreshToken);
  await user.save();

  res.cookie('refreshToken', nextRefreshToken, {
    ...cookieOptions,
    maxAge: Number(process.env.REFRESH_TOKEN_DAYS || 7) * 86400000
  });

  res.json({ message: 'Пароль успешно изменён' });
}

export async function favorites(req, res) {
  const items = await Favorite.find({ userId: req.user._id })
    .populate({
      path: 'newsId',
      populate: [
        { path: 'authorId', select: 'name avatar' },
        { path: 'categoryId', select: 'name slug' }
      ]
    })
    .sort({ createdAt: -1 })
    .lean();

  res.json({ items: items.map(item => item.newsId).filter(Boolean) });
}

export async function history(req, res) {
  const items = await ReadingHistory.find({ userId: req.user._id })
    .populate({
      path: 'newsId',
      populate: [
        { path: 'authorId', select: 'name avatar' },
        { path: 'categoryId', select: 'name slug' }
      ]
    })
    .sort({ viewedAt: -1 })
    .limit(50)
    .lean();

  res.json({ items: items.map(item => item.newsId).filter(Boolean) });
}

export async function adminUsers(req, res) {
  const items = await User.find()
    .select('name email avatar role status createdAt')
    .sort({ createdAt: -1 })
    .limit(300)
    .lean();

  res.json({ items });
}

export async function adminUserDetails(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ message: 'Пользователь не найден' });
  }

  const profile = await User.findById(req.params.id)
    .select('name email avatar role status createdAt')
    .lean();

  if (!profile) {
    return res.status(404).json({ message: 'Пользователь не найден' });
  }

  const [publishedNewsCount, totalCommentsCount, visibleCommentsCount, recentNews] = await Promise.all([
    News.countDocuments({ authorId: profile._id, status: 'published' }),
    Comment.countDocuments({ userId: profile._id }),
    Comment.countDocuments({ userId: profile._id, status: 'visible' }),
    News.find({ authorId: profile._id, status: 'published' })
      .select('title slug preview image views publishedAt categoryId')
      .populate('categoryId', 'name slug')
      .populate('authorId', 'name avatar')
      .sort({ publishedAt: -1, createdAt: -1 })
      .limit(6)
      .lean()
  ]);

  res.json({
    user: {
      ...profile,
      publishedNewsCount,
      totalCommentsCount,
      visibleCommentsCount
    },
    recentNews
  });
}

export async function updateUser(req, res) {
  const { role, status } = req.body;
  const allowedRoles = ['user', 'editor', 'moderator', 'admin'];

  if (role && !allowedRoles.includes(role)) {
    return res.status(400).json({ message: 'Некорректная роль' });
  }

  const user = await User.findById(req.params.id);

  if (!user) {
    return res.status(404).json({ message: 'Пользователь не найден' });
  }

  const isSelf = String(user._id) === String(req.user._id);

  if (isSelf && role && role !== 'admin') {
    return res.status(400).json({ message: 'Нельзя снять собственную роль администратора' });
  }

  if (isSelf && status === 'blocked') {
    return res.status(400).json({ message: 'Администратор не может заблокировать собственный аккаунт' });
  }

  if (role) user.role = role;
  if (status && ['active', 'blocked'].includes(status)) user.status = status;

  await user.save();
  res.json({ message: 'Пользователь обновлён' });
}

export async function myComments(req, res) {
  const items = await Comment.find({ userId: req.user._id })
    .populate('newsId', 'title slug')
    .sort({ createdAt: -1 })
    .limit(100)
    .lean();

  res.json({ items });
}

export async function publicProfile(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ message: 'Пользователь не найден' });
  }

  const profile = await User.findById(req.params.id)
    .select('name avatar role status createdAt')
    .lean();

  if (!profile || profile.status !== 'active') {
    return res.status(404).json({ message: 'Пользователь не найден' });
  }

  const [publishedNewsCount, visibleCommentsCount, recentNews] = await Promise.all([
    News.countDocuments({ authorId: profile._id, status: 'published' }),
    Comment.countDocuments({ userId: profile._id, status: 'visible' }),
    News.find({ authorId: profile._id, status: 'published' })
      .select('title slug preview image views publishedAt categoryId')
      .populate('categoryId', 'name slug')
      .populate('authorId', 'name avatar')
      .sort({ publishedAt: -1, createdAt: -1 })
      .limit(4)
      .lean()
  ]);

  res.json({
    user: {
      _id: profile._id,
      name: profile.name,
      avatar: profile.avatar,
      role: profile.role,
      createdAt: profile.createdAt,
      publishedNewsCount,
      visibleCommentsCount
    },
    recentNews
  });
}
