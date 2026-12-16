import Redis from 'ioredis';

export const redis = new Redis(process.env.REDIS_URL, {
  lazyConnect: true,
  maxRetriesPerRequest: 2,
  retryStrategy: times => Math.min(times * 500, 5000)
});

redis.on('error', err => console.error('Redis error:', err.message));

export async function connectRedis() {
  await redis.connect();
  await redis.ping();
  console.log('Redis connected');
}
