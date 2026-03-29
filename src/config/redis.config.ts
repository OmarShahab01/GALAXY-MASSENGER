import { RedisOptions } from 'ioredis';

export const redisConfig: RedisOptions = {
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT || '6379'),
  password: process.env.REDIS_PASSWORD || undefined,
  db: parseInt(process.env.REDIS_DB || '0'),
  retryStrategy: (times) => {
    return Math.min(times * 50, 2000);
  },
  lazyConnect: true,
  maxRetriesPerRequest: null,
  enableReadyCheck: false,
  keepAlive: true,
};

export const redisCacheConfig = {
  ttl: parseInt(process.env.REDIS_CACHE_TTL || '3600'), // 1 hour default
  prefix: process.env.REDIS_PREFIX || 'galaxy:',
};
