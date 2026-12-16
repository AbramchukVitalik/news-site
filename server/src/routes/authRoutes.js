import { Router } from 'express';
import { body } from 'express-validator';
import { register, login, refresh, logout, requestPasswordReset, resetPassword } from '../controllers/authController.js';
import rateLimit from 'express-rate-limit';
import { validate } from '../middleware/validate.js';

const r = Router();

r.post('/register', [body('name').trim().isLength({
  min: 2,
  max: 60
}), body('email').isEmail().normalizeEmail(), body('password').isLength({
  min: 8,
  max: 100
})], validate, register);

r.post('/login', [body('email').isEmail().normalizeEmail(), body('password').isString()], validate, login);

r.post('/forgot-password', rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false
}), [body('email').isEmail().normalizeEmail()], validate, requestPasswordReset);

r.post('/reset-password', [
  body('token').isString().isLength({ min: 64, max: 64 }),
  body('password').isString().isLength({ min: 8, max: 100 })
], validate, resetPassword);

r.post('/refresh', refresh);

r.post('/logout', logout);

export default r;
