import { Controller, Get, Inject } from "@nestjs/common";
import { getConnectionToken } from "@nestjs/typeorm";
import { DataSource } from "typeorm";
import { RedisPubSub } from "../gateways/redis-pubsub.service";

@Controller("health")
export class HealthController {
  constructor(
    @Inject(getConnectionToken()) private dataSource: DataSource,
    @Inject(RedisPubSub) private redisPubSub: RedisPubSub,
  ) {}

  @Get()
  async healthCheck() {
    const health = {
      status: "ok",
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      services: {
        database: "unknown",
        redis: "unknown",
      },
    };

    try {
      // Check database connectivity
      if (this.dataSource.isInitialized) {
        await this.dataSource.query("SELECT 1");
        health.services.database = "healthy";
      } else {
        health.services.database = "not-initialized";
        health.status = "degraded";
      }
    } catch (error) {
      health.services.database = "unhealthy";
      health.status = "degraded";
    }

    try {
      // Check Redis connectivity
      const pong = await this.redisPubSub.redis.ping();
      health.services.redis = pong === "PONG" ? "healthy" : "unhealthy";
      if (pong !== "PONG") {
        health.status = "degraded";
      }
    } catch (error) {
      health.services.redis = "unhealthy";
      health.status = "degraded";
    }

    return health;
  }
}
