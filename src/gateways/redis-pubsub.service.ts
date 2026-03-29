import { Injectable, OnModuleInit, OnModuleDestroy } from "@nestjs/common";
import { Redis } from "ioredis";
import { redisConfig } from "../config/redis.config";

@Injectable()
export class RedisPubSub implements OnModuleInit, OnModuleDestroy {
  public readonly redis: Redis;
  private readonly prefix: string;

  constructor() {
    this.redis = new Redis(redisConfig);
    this.prefix = "galaxy:";
  }

  async onModuleInit() {
    await this.redis.ping();
  }

  async onModuleDestroy() {
    await this.redis.quit();
  }

  async publish(channel: string, message: any): Promise<number> {
    return this.redis.publish(
      `${this.prefix}${channel}`,
      JSON.stringify(message),
    );
  }

  async subscribe(
    channel: string,
    callback: (message: any) => void,
  ): Promise<void> {
    await this.redis.subscribe(`${this.prefix}${channel}`, (err, count) => {
      if (err) {
        console.error("Redis subscription error:", err);
        return;
      }
    });

    this.redis.on("message", (channelName, message) => {
      if (channelName === `${this.prefix}${channel}`) {
        try {
          callback(JSON.parse(message));
        } catch (error) {
          console.error("Failed to parse Redis message:", error);
        }
      }
    });
  }

  async unsubscribe(channel: string): Promise<void> {
    await this.redis.unsubscribe(`${this.prefix}${channel}`);
  }

  // User presence management
  async setUserOnline(userId: string, connectionId: string): Promise<void> {
    const key = `${this.prefix}user:${userId}:connections`;
    await this.redis.sadd(key, connectionId);
    await this.redis.expire(key, 3600); // 1 hour TTL
    await this.redis.set(
      `${this.prefix}user:${userId}:status`,
      "online",
      "EX",
      3600,
    );
  }

  async removeUserConnection(
    userId: string,
    connectionId: string,
  ): Promise<void> {
    const key = `${this.prefix}user:${userId}:connections`;
    await this.redis.srem(key, connectionId);
  }

  async hasUserConnections(userId: string): Promise<boolean> {
    const key = `${this.prefix}user:${userId}:connections`;
    const count = await this.redis.scard(key);
    return count > 0;
  }

  async getUserConnections(userId: string): Promise<string[]> {
    const key = `${this.prefix}user:${userId}:connections`;
    return this.redis.smembers(key);
  }

  async getOnlineUsers(): Promise<string[]> {
    const cursor = await this.redis.scan(
      0,
      "MATCH",
      `${this.prefix}user:*:status`,
    );
    const keys = cursor[1] as string[];
    const onlineUsers: string[] = [];

    for (const key of keys) {
      const status = await this.redis.get(key);
      if (status === "online") {
        const userId = key.split(":")[2];
        const hasConnections = await this.hasUserConnections(userId);
        if (hasConnections) {
          onlineUsers.push(userId);
        } else {
          await this.redis.del(key);
        }
      }
    }

    return onlineUsers;
  }

  // Caching
  async get<T>(key: string): Promise<T | null> {
    const value = await this.redis.get(key);
    if (!value) return null;
    try {
      return JSON.parse(value) as T;
    } catch {
      return value as unknown as T;
    }
  }

  async set(key: string, value: any, ttl?: number): Promise<void> {
    const serialized =
      typeof value === "string" ? value : JSON.stringify(value);
    if (ttl) {
      await this.redis.setex(key, ttl, serialized);
    } else {
      await this.redis.set(key, serialized);
    }
  }

  async del(key: string): Promise<void> {
    await this.redis.del(key);
  }
}
