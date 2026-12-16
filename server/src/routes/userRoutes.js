import { Router } from 'express';
import multer from 'multer';
import crypto from 'node:crypto';
import { body } from 'express-validator';
import { adminUserDetails, adminUsers, favorites, history, me, myComments, publicProfile, updateMe, updateMyEmail, updateMyPassword, updateUser } from '../controllers/userController.js';
import { protect, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';

const imageExtensions = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp'
};

const upload = multer({
  storage: multer.diskStorage({
    destination: 'uploads/',
    filename: (request, file, callback) => {
      callback(null, `${crypto.randomUUID()}${imageExtensions[file.mimetype]}`);
    }
  }),
  limits: {
    fileSize: 3 * 1024 * 1024
  },
  fileFilter: (request, file, callback) => {
    if (!imageExtensions[file.mimetype]) {
      const error = new Error('Допустимы только изображения JPG, PNG и WebP');
      error.status = 400;
      callback(error);
      return;
    }
    callback(null, true);
  }
});

const router = Router();

router.get('/me', protect, me);

router.patch('/me', protect, upload.single('avatar'), updateMe);

router.patch('/me/email', protect, [body('email').isEmail().normalizeEmail(), body('currentPassword').isString().notEmpty()], validate, updateMyEmail);

router.patch('/me/password', protect, [body('currentPassword').isString().notEmpty(), body('newPassword').isString().isLength({
  min: 8,
  max: 100
})], validate, updateMyPassword);

router.get('/me/favorites', protect, favorites);

router.get('/me/history', protect, history);

router.get('/me/comments', protect, myComments);

router.get('/admin/all', protect, authorize('admin'), adminUsers);

router.get('/admin/:id', protect, authorize('admin'), adminUserDetails);

router.patch('/admin/:id', protect, authorize('admin'), updateUser);

router.get('/:id', publicProfile);

export default router;
