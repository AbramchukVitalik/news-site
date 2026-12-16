import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';

export function accessToken(user) {
  return jwt.sign({
    sub: user._id,
    role: user.role
  }, process.env.JWT_ACCESS_SECRET, {
    expiresIn: process.env.ACCESS_TOKEN_TTL || '15m'
  });
}

export function refreshToken(user) {
  return jwt.sign({
    sub: user._id,
    jti: crypto.randomUUID()
  }, process.env.JWT_REFRESH_SECRET, {
    expiresIn: `${Number(process.env.REFRESH_TOKEN_DAYS || 7)}d`
  });
}

export function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}
