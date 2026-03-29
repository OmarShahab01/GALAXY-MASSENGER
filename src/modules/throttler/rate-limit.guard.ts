import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { Inject } from '@nestjs/common';
import { RedisPubSub } from '../gateways/redis-pubsub.service';

@Injectable()
export class RateLimitGuard implements CanActivate {
  constructor(private redisPubSub: RedisPubSub) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const userId = request.user?.userId || request.ip;

    const key = `rate-limit:${request.method}:${request.url}:${userId}`;
    const count = await this.redisPubSub.get<number>(key) || 0;

    if (count >= 100) {
      throw new ForbiddenException('Too many requests. Please try again later.');
    }

    await this.redisPubSub.set(key, count + 1, 3600);
    return true;
  }
}
