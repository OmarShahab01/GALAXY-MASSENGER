import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, In } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import { ChatEntity } from '../../entities/chat.entity';
import { ChatMemberEntity } from '../../entities/chat-member.entity';
import { MessageEntity } from '../../entities/message.entity';
import { UserEntity } from '../../entities/user.entity';
import { ChatDto, ChatParticipantDto, MessageDto } from './dto/chat.dto';
import { CreateChatDto } from './dto/create-chat.dto';
import { SendMessageDto } from './dto/send-message.dto';
import { GetMessagesDto } from './dto/get-messages.dto';
import { UsersService } from '../users/users.service';

@Injectable()
export class ChatService {
  constructor(
    @InjectRepository(ChatEntity)
    private chatRepository: Repository<ChatEntity>,
    @InjectRepository(ChatMemberEntity)
    private chatMemberRepository: Repository<ChatMemberEntity>,
    @InjectRepository(MessageEntity)
    private messageRepository: Repository<MessageEntity>,
    @InjectRepository(UserEntity)
    private userRepository: Repository<UserEntity>,
    private usersService: UsersService,
    private dataSource: DataSource,
  ) {}

  async createChat(userId: string, participantsDto: any[]): Promise<ChatDto> {
    const participantIds = participantsDto.map((p) => p.userId);

    if (participantIds.length < 1 || participantIds.length > 100) {
      throw new BadRequestException(
        'Chat must have between 1 and 100 participants',
      );
    }

    const users = await this.usersService.findByIds([
      userId,
      ...participantIds,
    ]);

    if (users.length !== participantIds.length + 1) {
      throw new BadRequestException(
        'One or more participants not found',
      );
    }

    const chatType =
      participantIds.length === 1 ? 'private' : ('group' as any);

    const chat = this.chatRepository.create({
      type: chatType,
    });

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      await queryRunner.manager.save(chat);

      const now = new Date();

      // Add creator as owner/participant
      const creatorMember = this.chatMemberRepository.create({
        chatId: chat.id,
        userId,
        role: chatType === 'group' ? 'owner' : 'member',
        joinedAt: now,
      });

      await queryRunner.manager.save(creatorMember);

      // Add other participants
      for (const participantId of participantIds) {
        const member = this.chatMemberRepository.create({
          chatId: chat.id,
          userId: participantId,
          role: chatType === 'group' ? 'member' : undefined,
          joinedAt: now,
        });
        await queryRunner.manager.save(member);
      }

      await queryRunner.commitTransaction();
      await queryRunner.release();

      return this.toChatDto(chat, [userId, ...participantIds]);
    } catch (error) {
      await queryRunner.rollbackTransaction();
      await queryRunner.release();
      throw error;
    }
  }

  async getUserChats(
    userId: string,
    type?: 'private' | 'group',
  ): Promise<ChatDto[]> {
    const memberships = await this.chatMemberRepository
      .createQueryBuilder('member')
      .innerJoin('member.chat', 'chat')
      .leftJoinAndSelect('chat.messages', 'messages')
      .where('member.userId = :userId', { userId })
      .andWhere('member.leftAt IS NULL')
      .andWhere(type ? 'chat.type = :type' : '', { type })
      .orderBy('chat.createdAt', 'DESC')
      .limit(100)
      .getMany();

    const chats = memberships.map((member) => member.chat);
    const allUserIds = chats.flatMap((chat) =>
      chat.members?.map((m: any) => m.userId) || [],
    );

    const users = await this.usersService.findByIds([...new Set(allUserIds)]);

    return chats.map((chat) =>
      this.toChatDto(chat, memberships[0]?.members?.map((m: any) => m.userId) || []),
    );
  }

  async getChat(
    chatId: string,
    userId: string,
  ): Promise<ChatDto | null> {
    const membership = await this.chatMemberRepository.findOne({
      where: {
        chatId,
        userId,
        leftAt: null,
      },
      relations: ['chat', 'chat.members', 'chat.members.user'],
    });

    if (!membership) {
      return null;
    }

    const userIds = membership.chat.members?.map((m) => m.userId) || [];
    return this.toChatDto(membership.chat, userIds);
  }

  async sendMessage(
    chatId: string,
    senderId: string,
    sendMessageDto: SendMessageDto,
  ): Promise<MessageDto> {
    const membership = await this.chatMemberRepository.findOne({
      where: {
        chatId,
        userId: senderId,
        leftAt: null,
      },
    });

    if (!membership) {
      throw new ForbiddenException('Not a member of this chat');
    }

    const message = this.messageRepository.create({
      chatId,
      senderId,
      content: sendMessageDto.content,
      messageType: sendMessageDto.messageType || 'text',
      fileUrl: sendMessageDto.fileUrl || null,
      fileName: sendMessageDto.fileName || null,
      fileSize: sendMessageDto.fileSize || null,
      mimeType: sendMessageDto.mimeType || null,
    });

    await this.messageRepository.save(message);

    // Update chat's last message
    await this.chatRepository
      .createQueryBuilder()
      .update(ChatEntity)
      .set({ lastMessageId: message.id })
      .where('id = :id', { id: chatId })
      .execute();

    return this.toMessageDto(message);
  }

  async getMessages(
    chatId: string,
    userId: string,
    getMessagesDto: GetMessagesDto,
  ): Promise<{ messages: MessageDto[]; hasMore: boolean }> {
    const membership = await this.chatMemberRepository.findOne({
      where: {
        chatId,
        userId,
        leftAt: null,
      },
    });

    if (!membership) {
      throw new ForbiddenException('Not a member of this chat');
    }

    const limit = getMessagesDto.limit || 50;
    const offset = getMessagesDto.offset || 0;

    const [messages, total] = await this.messageRepository
      .createQueryBuilder('message')
      .where('message.chatId = :chatId', { chatId })
      .orderBy('message.createdAt', 'DESC')
      .limit(limit + 1)
      .offset(offset)
      .getManyAndCount();

    const hasMore = messages.length > limit;
    const paginatedMessages = hasMore ? messages.slice(0, -1) : messages;

    // Get sender details
    const senderIds = [...new Set(paginatedMessages.map((m) => m.senderId))];
    const senders = await this.usersService.findByIds(senderIds);
    const senderMap = new Map(senders.map((s) => [s.id, s]));

    const messageDtos = paginatedMessages
      .reverse()
      .map((message) => {
        const dto = this.toMessageDto(message);
        dto.sender = {
          id: senderMap.get(message.senderId).id,
          email: senderMap.get(message.senderId).email,
          username: senderMap.get(message.senderId).username,
          firstName: senderMap.get(message.senderId).firstName,
          lastName: senderMap.get(message.senderId).lastName,
          avatarUrl: senderMap.get(message.senderId).avatarUrl,
          isOnline: senderMap.get(message.senderId).isOnline,
          lastSeen: senderMap.get(message.senderId).lastSeen,
        };
        return dto;
      });

    return {
      messages: messageDtos,
      hasMore,
    };
  }

  async markAsRead(
    chatId: string,
    userId: string,
    messageId?: string,
  ): Promise<{ success: boolean }> {
    const membership = await this.chatMemberRepository.findOne({
      where: {
        chatId,
        userId,
        leftAt: null,
      },
    });

    if (!membership) {
      throw new ForbiddenException('Not a member of this chat');
    }

    const query = this.messageRepository
      .createQueryBuilder()
      .update(MessageEntity)
      .set({
        isRead: true,
        readAt: new Date(),
      })
      .where('chatId = :chatId', { chatId })
      .andWhere('senderId != :userId', { userId })
      .andWhere('isRead = :isRead', { isRead: false });

    if (messageId) {
      query.andWhere('id = :messageId', { messageId });
    }

    await query.execute();

    return { success: true };
  }

  private async toChatDto(
    chat: ChatEntity,
    memberUserIds: string[],
  ): Promise<ChatDto> {
    const members = await this.chatMemberRepository.find({
      where: { chatId: chat.id, leftAt: null },
      relations: ['user'],
    });

    const dto = new ChatDto();
    dto.id = chat.id;
    dto.type = chat.type;
    dto.lastMessageId = chat.lastMessageId;
    dto.createdAt = chat.createdAt;
    dto.participants = members.map((m) => {
      const participant = new ChatParticipantDto();
      participant.id = m.id;
      participant.userId = m.user.id;
      participant.role = m.role;
      participant.joinedAt = m.joinedAt;
      participant.user = {
        id: m.user.id,
        email: m.user.email,
        username: m.user.username,
        firstName: m.user.firstName,
        lastName: m.user.lastName,
        avatarUrl: m.user.avatarUrl,
        isOnline: m.user.isOnline,
        lastSeen: m.user.lastSeen,
      };
      return participant;
    });

    if (chat.lastMessageId) {
      const lastMessage = await this.messageRepository.findOne({
        where: { id: chat.lastMessageId },
        relations: ['sender'],
      });
      if (lastMessage) {
        dto.lastMessage = this.toMessageDto(lastMessage);
      }
    }

    return dto;
  }

  private toMessageDto(message: MessageEntity): MessageDto {
    const dto = new MessageDto();
    dto.id = message.id;
    dto.chatId = message.chatId;
    dto.senderId = message.senderId;
    dto.content = message.content;
    dto.messageType = message.messageType;
    dto.fileUrl = message.fileUrl;
    dto.fileName = message.fileName;
    dto.fileSize = message.fileSize;
    dto.mimeType = message.mimeType;
    dto.isRead = message.isRead;
    dto.readAt = message.readAt;
    dto.createdAt = message.createdAt;
    return dto;
  }
}
