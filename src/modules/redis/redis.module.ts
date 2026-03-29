import { Global, Module } from '@nestjs/common';
import { RedisPubSub } from '../gateways/redis-pubsub.service';

@Global()
@Module({
  providers: [RedisPubSub],
  exports: [RedisPubSub],
})
export class RedisModule {}
