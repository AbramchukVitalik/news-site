import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import User from '../models/User.js';
import { accessToken, refreshToken, hashToken } from '../services/tokens.js';
import { sendPasswordResetEmail } from '../services/mailer.js';

const cookieOptions = {
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
  path: '/api/auth'
};

function publicUser(user) {
  return {
    _id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    avatar: user.avatar,
    status: user.status
  };
}

export async function register(req, res) {
  const {
    name,
    email,
    password
  } = req.body;
  if (!name || !email || !password || password.length < 8) return res.status(400).json({
    message: 'Укажите имя, email и пароль минимум из 8 символов'
  });
  const exists = await User.findOne({
    email
  });
  if (exists) return res.status(409).json({
    message: 'Пользователь с таким email уже существует'
  });
  const user = await User.create({
    name,
    email,
    passwordHash: await bcrypt.hash(password, 12)
  });
  const refresh = refreshToken(user);
  user.refreshTokenHash = hashToken(refresh);
  await user.save();
  res.cookie('refreshToken', refresh, {
    ...cookieOptions,
    maxAge: Number(process.env.REFRESH_TOKEN_DAYS || 7) * 86400000
  });
  res.status(201).json({
    user: publicUser(user),
    accessToken: accessToken(user)
  });
}

export async function login(req, res) {
  const {
    email,
    password
  } = req.body;
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const user = await User.findOne({
    email: normalizedEmail
  }).select('+passwordHash +refreshTokenHash');
  if (!user || !(await bcrypt.compare(password || '', user.passwordHash))) return res.status(401).json({
    message: 'Неверный email или пароль'
  });
  if (user.status !== 'active') return res.status(403).json({
    message: 'Аккаунт заблокирован'
  });
  const refresh = refreshToken(user);
  user.refreshTokenHash = hashToken(refresh);
  await user.save();
  res.cookie('refreshToken', refresh, {
    ...cookieOptions,
    maxAge: Number(process.env.REFRESH_TOKEN_DAYS || 7) * 86400000
  });
  res.json({
    user: publicUser(user),
    accessToken: accessToken(user)
  });
}

export async function refresh(req, res) {
  const token = req.cookies.refreshToken;
  if (!token) return res.status(401).json({
    message: 'Refresh token отсутствует'
  });
  try {
    const payload = jwt.verify(token, process.env.JWT_REFRESH_SECRET);
    const user = await User.findById(payload.sub).select('+refreshTokenHash');
    if (!user || !user.refreshTokenHash || user.refreshTokenHash !== hashToken(token) || user.status !== 'active') throw new Error('Invalid token');
    // Keep the refresh token stable until expiry. Rotating it on every call
    // makes parallel refresh requests (multiple tabs / StrictMode) invalidate
    // each other's cookies and can lock the user out until a new login.
    res.json({
      accessToken: accessToken(user),
      user: publicUser(user)
    });
  } catch {
    // Do not clear a possibly newer cookie: another tab may have logged in
    // while this request was in flight.
    res.status(401).json({
      message: 'Refresh token недействителен'
    });
  }
}

export async function logout(req, res) {
  if (req.cookies.refreshToken) {
    try {
      const p = jwt.verify(req.cookies.refreshToken, process.env.JWT_REFRESH_SECRET);
      await User.findByIdAndUpdate(p.sub, {
        $unset: {
          refreshTokenHash: 1
        }
      });
    } catch {}
  }
  res.clearCookie('refreshToken', cookieOptions);
  res.json({
    message: 'Вы вышли из аккаунта'
  });
}


export async function requestPasswordReset(req, res) {
  const normalizedEmail = String(req.body.email || '').trim().toLowerCase();

  // Check configuration before looking up the account so this response does
  // not reveal whether an email address is registered.
  if (!process.env.SMTP_HOST || !(process.env.MAIL_FROM || process.env.SMTP_USER)) {
    return res.status(503).json({
      message: 'Восстановление пароля пока не настроено. Обратитесь к администратору сайта.'
    });
  }

  const user = await User.findOne({ email: normalizedEmail });

  if (user && user.status === 'active') {
    const token = crypto.randomBytes(32).toString('hex');
    user.passwordResetTokenHash = hashToken(token);
    user.passwordResetExpiresAt = new Date(Date.now() + 60 * 60 * 1000);
    await user.save();

    const appUrl = process.env.CLIENT_URL || process.env.CLIENT_ORIGIN?.split(',')[0] || 'http://localhost:5173';
    const resetUrl = new URL('/reset-password', appUrl);
    resetUrl.searchParams.set('token', token);

    try {
      await sendPasswordResetEmail({
        to: user.email,
        resetUrl: resetUrl.toString(),
        expiresInMinutes: 60
      });
    } catch (error) {
      console.error('Password reset email could not be sent:', error.message);
      // Keep the same public response for known and unknown accounts.
    }
  }

  res.json({
    message: 'Если аккаунт с таким email существует, письмо со ссылкой для восстановления отправлено.'
  });
}

export async function resetPassword(req, res) {
  const token = String(req.body.token || '').trim();
  const password = String(req.body.password || '');

  if (!/^[a-f0-9]{64}$/i.test(token) || password.length < 8 || password.length > 100) {
    return res.status(400).json({
      message: 'Ссылка недействительна или срок её действия истёк.'
    });
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const updatedUser = await User.findOneAndUpdate({
    passwordResetTokenHash: hashToken(token),
    passwordResetExpiresAt: { $gt: new Date() },
    status: 'active'
  }, {
    $set: {
      passwordHash,
      refreshTokenHash: null
    },
    $unset: {
      passwordResetTokenHash: 1,
      passwordResetExpiresAt: 1
    }
  }, {
    new: false,
    runValidators: true
  });

  if (!updatedUser) {
    return res.status(400).json({
      message: 'Ссылка недействительна или срок её действия истёк.'
    });
  }

  res.clearCookie('refreshToken', cookieOptions);
  res.json({
    message: 'Пароль успешно изменён. Теперь войдите с новым паролем.'
  });
}
