import crypto from 'node:crypto';
import DailyVisit from '../models/DailyVisit.js';

export async function trackVisit(req, res) {
  if (!req.user?._id) {
    return res.status(401).json({ message: 'Для учёта активности войдите в аккаунт.' });
  }

  // Analytics are account-based: one record per account per calendar day,
  // regardless of the number of browsers or devices used by that account.
  const secret = process.env.JWT_ACCESS_SECRET || 'pulse-account-analytics';
  const accountKeyHash = crypto
    .createHash('sha256')
    .update(`${secret}:account:${req.user._id}`)
    .digest('hex');
  const dateKey = new Date().toISOString().slice(0, 10);
  const lastPath = String(req.body?.path || '/').slice(0, 300);

  await DailyVisit.findOneAndUpdate({ visitorHash: accountKeyHash, dateKey }, {
    $set: {
      userId: req.user._id,
      lastVisitedAt: new Date(),
      lastPath
    },
    $inc: { pageViews: 1 }
  }, {
    upsert: true,
    new: true,
    setDefaultsOnInsert: true
  });

  res.status(204).end();
}
