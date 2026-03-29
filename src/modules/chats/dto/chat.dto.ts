import { Expose } from 'class-transformer';
import { ChatType } from '../../entities/chat.entity';

export class ChatDto {
  @Expose()
  id: string;

  @Expose()
  type: ChatType;

  @Expose()
  lastMessageId: string | null;

  @Expose()
  createdAt: Date;

  @Expose()
  participants: ChatParticipantDto[];

  @Expose()
  lastMessage?: MessageDto;
}

export class ChatParticipantDto {
  @Expose()
  id: string;

  @Expose()
  userId: string;

  @Expose()
  role: string;

  @Expose()
  joinedAt: Date;

  @Expose()
  user: UserDto;
}

export class MessageDto {
  @Expose()
  id: string;

  @Expose()
  chatId: string;

  @Expose()
  senderId: string;

  @Expose()
  content: string;

  @Expose()
  messageType: string;

  @Expose()
  fileUrl: string | null;

  @Expose()
  fileName: string | null;

  @Expose()
  fileSize: number | null;

  @Expose()
  mimeType: string | null;

  @Expose()
  isRead: boolean;

  @Expose()
  readAt: Date | null;

  @Expose()
  createdAt: Date;

  @Expose()
  sender?: UserDto;
}

export class UserDto {
  @Expose()
  id: string;

  @Expose()
  email: string;

  @Expose()
  username: string;

  @Expose()
  firstName: string | null;

  @Expose()
  lastName: string | null;

  @Expose()
  avatarUrl: string | null;

  @Expose()
  isOnline: boolean;

  @Expose()
  lastSeen: Date | null;
}
