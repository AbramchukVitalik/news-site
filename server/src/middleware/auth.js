import jwt from 'jsonwebtoken';
import User from '../models/User.js';

export async function protect(req, res, next) {
  try {
    const token = (req.headers.authorization || '').startsWith('Bearer ') ? req.headers.authorization.slice(7) : null;
    if (!token) return res.status(401).json({
      message: 'Требуется авторизация'
    });
    const payload = jwt.verify(token, process.env.JWT_ACCESS_SECRET);
    const user = await User.findById(payload.sub);
    if (!user || user.status !== 'active') return res.status(401).json({
      message: 'Аккаунт недоступен'
    });
    req.user = user;
    next();
  } catch {
    return res.status(401).json({
      message: 'Недействительный или просроченный токен'
    });
  }
}

export const authorize = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) return res.status(403).json({
    message: 'Недостаточно прав'
  });
  next();
};

export async function optionalAuth(req, res, next) {
  try {
    const token = (req.headers.authorization || '').startsWith('Bearer ') ? req.headers.authorization.slice(7) : null;
    if (token) {
      const payload = jwt.verify(token, process.env.JWT_ACCESS_SECRET);
      const user = await User.findById(payload.sub);
      if (user && user.status === 'active') req.user = user;
    }
  } catch {}
  next();
}
