import 'dotenv/config';
import app from './app.js';
import NewsView from './models/NewsView.js';
import { connectDatabase } from './config/database.js';
import { connectRedis, redis } from './config/redis.js';

const port = process.env.PORT || 5000;

async function start() {
  await connectDatabase();
  // Ensure the unique per-article/viewer/day index exists even when autoIndex is disabled.
  await NewsView.createIndexes();
  try {
    await connectRedis();
  } catch (e) {
    console.error('Redis unavailable; API will continue without cache:', e.message);
  }
  app.listen(port, () => console.log(`API listening on ${port}`));
}

start().catch(err => {
  console.error('Startup failed:', err);
  process.exit(1);
});

process.on('SIGTERM', async () => {
  await redis.quit().catch(() => {});
  process.exit(0);
});
