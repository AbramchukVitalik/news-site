import { redis } from '../config/redis.js';

const PREFIX = 'newsportal:';

export async function cacheGet(key) {
  try {
    const value = await redis.get(PREFIX + key);
    return value ? JSON.parse(value) : null;
  } catch {
    return null;
  }
}

export async function cacheSet(key, value, ttl = 300) {
  try {
    await redis.set(PREFIX + key, JSON.stringify(value), 'EX', ttl);
  } catch (e) {
    console.error('Cache write failed:', e.message);
  }
}

export async function cacheDelete(...keys) {
  try {
    const patternKeys = keys.map(k => PREFIX + k);
    if (patternKeys.length) await redis.del(...patternKeys);
  } catch (e) {
    console.error('Cache invalidation failed:', e.message);
  }
}

export async function cacheDeletePattern(pattern) {
  try {
    let cursor = '0';
    do {
      const [next, keys] = await redis.scan(cursor, 'MATCH', PREFIX + pattern, 'COUNT', 100);
      cursor = next;
      if (keys.length) await redis.del(...keys);
    } while (cursor !== '0');
  } catch (e) {
    console.error('Cache pattern invalidation failed:', e.message);
  }
}
