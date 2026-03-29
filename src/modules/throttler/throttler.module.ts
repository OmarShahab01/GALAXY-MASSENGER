import { Module } from '@nestjs/common';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';

@Module({
  imports: [
    ThrottlerModule.forRoot([
      {
        ttl: 60 * 60 * 1000, // 1 hour
        limit: 100, // 100 requests per hour
      },
      {
        ttl: 60 * 1000, // 1 minute
        limit: 10, // 10 requests per minute for specific endpoints
      },
    ]),
  ],
  providers: [ThrottlerGuard],
  exports: [ThrottlerGuard],
})
export class ThrottlerModuleCustom {}
