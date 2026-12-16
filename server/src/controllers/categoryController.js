import Category from '../models/Category.js';
import News from '../models/News.js';
import { cacheGet, cacheSet, cacheDeletePattern } from '../services/cache.js';

const slugify = s => s.toLowerCase().trim().replace(/[^a-zа-яё0-9]+/gi, '-').replace(/^-|-$/g, '');

export async function listCategories(req, res) {
  const key = 'categories';
  const c = await cacheGet(key);
  if (c) return res.json({
    items: c,
    cached: true
  });
  const items = await Category.find().sort({
    name: 1
  }).lean();
  await cacheSet(key, items, 600);
  res.json({
    items,
    cached: false
  });
}

export async function createCategory(req, res) {
  const item = await Category.create({
    name: req.body.name,
    slug: req.body.slug || slugify(req.body.name),
    description: req.body.description || ''
  });
  await cacheDeletePattern('*');
  res.status(201).json(item);
}

export async function updateCategory(req, res) {
  const data = {
    ...req.body
  };
  if (data.name && !data.slug) data.slug = slugify(data.name);
  const item = await Category.findByIdAndUpdate(req.params.id, data, {
    new: true,
    runValidators: true
  });
  if (!item) return res.status(404).json({
    message: 'Категория не найдена'
  });
  await cacheDeletePattern('*');
  res.json(item);
}

export async function deleteCategory(req, res) {
  const used = await News.exists({
    categoryId: req.params.id
  });
  if (used) return res.status(409).json({
    message: 'Нельзя удалить категорию, пока к ней привязаны новости'
  });
  const item = await Category.findByIdAndDelete(req.params.id);
  if (!item) return res.status(404).json({
    message: 'Категория не найдена'
  });
  await cacheDeletePattern('*');
  res.json({
    message: 'Категория удалена'
  });
}
