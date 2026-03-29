import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { typeOrmConfig } from './config/typeorm.config';
import { jwtConfig } from './config/jwt.config';
import { AuthModule } from './modules/auth/auth.module';
import { UsersModule } from './modules/users/users.module';
import { ChatsModule } from './modules/chats/chats.module';
import { RedisModule } from './modules/redis/redis.module';
import { AppThrottlerModule } from './modules/throttler/app-throttler.module';
import { ChatGateway } from './gateways/chat.gateway';
import { HealthController } from './common/health.controller';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
    TypeOrmModule.forRoot(typeOrmConfig),
    JwtModule.register(jwtConfig),
    PassportModule,
    AuthModule,
    UsersModule,
    ChatsModule,
    RedisModule,
    AppThrottlerModule,
  ],
  controllers: [HealthController],
  providers: [ChatGateway],
})
export class AppModule {}
