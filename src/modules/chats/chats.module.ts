import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ChatsController } from './chat.controller';
import { ChatService } from './chat.service';
import { ChatEntity } from '../../entities/chat.entity';
import { ChatMemberEntity } from '../../entities/chat-member.entity';
import { MessageEntity } from '../../entities/message.entity';
import { UsersModule } from '../users/users.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      ChatEntity,
      ChatMemberEntity,
      MessageEntity,
    ]),
    UsersModule,
  ],
  controllers: [ChatsController],
  providers: [ChatService],
  exports: [ChatService],
})
export class ChatsModule {}
