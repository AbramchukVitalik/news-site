import { Router } from 'express';
import { listNews, popularNews, discussedNews, relatedNews, getNews, adminListNews, createNews, updateNews, deleteNews } from '../controllers/newsController.js';
import { protect, authorize, optionalAuth } from '../middleware/auth.js';
import multer from 'multer';
import path from 'node:path';
import crypto from 'node:crypto';

const upload = multer({
  storage: multer.diskStorage({
    destination: 'uploads/',
    filename: (req, file, cb) => cb(null, crypto.randomUUID() + path.extname(file.originalname).toLowerCase())
  }),
  limits: {
    fileSize: 5 * 1024 * 1024
  },
  fileFilter: (req, file, cb) => cb(null, /^image\/(jpeg|png|webp|gif)$/.test(file.mimetype))
});

const r = Router();

r.get('/', listNews);

r.get('/popular', popularNews);
r.get('/discussed', discussedNews);
r.get('/:slug/related', relatedNews);

r.get('/admin/all', protect, authorize('admin', 'editor'), adminListNews);

r.get('/:slug', optionalAuth, getNews);

r.post('/', protect, authorize('admin', 'editor'), upload.single('image'), createNews);

r.patch('/:id', protect, authorize('admin', 'editor'), upload.single('image'), updateNews);

r.delete('/:id', protect, authorize('admin'), deleteNews);

export default r;
