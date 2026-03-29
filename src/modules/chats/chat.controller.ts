import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  ParseUUIDPipe,
  Query,
  UseGuards,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { ChatService } from './chat.service';
import { CreateChatDto } from './dto/create-chat.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { SendMessageDto } from './dto/send-message.dto';
import { ChatDto } from './dto/chat.dto';
import { GetMessagesDto } from './dto/get-messages.dto';

@Controller('chats')
@UseGuards(JwtAuthGuard)
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  @Post()
  async createChat(
    @Body() createChatDto: CreateChatDto,
    @CurrentUser() currentUser: any,
  ) {
    const chat = await this.chatService.createChat(
      currentUser.userId,
      createChatDto.participants,
    );
    return chat;
  }

  @Get()
  async getUserChats(
    @CurrentUser() currentUser: any,
    @Query('type') type?: 'private' | 'group',
  ) {
    return this.chatService.getUserChats(currentUser.userId, type);
  }

  @Get(':chatId')
  async getChat(
    @Param('chatId', ParseUUIDPipe) chatId: string,
    @CurrentUser() currentUser: any,
  ) {
    const chat = await this.chatService.getChat(chatId, currentUser.userId);
    if (!chat) {
      throw new NotFoundException('Chat not found');
    }
    return chat;
  }

  @Post(':chatId/messages')
  async sendMessage(
    @Param('chatId', ParseUUIDPipe) chatId: string,
    @Body() sendMessageDto: SendMessageDto,
    @CurrentUser() currentUser: any,
  ) {
    const message = await this.chatService.sendMessage(
      chatId,
      currentUser.userId,
      sendMessageDto,
    );
    return message;
  }

  @Get(':chatId/messages')
  async getMessages(
    @Param('chatId', ParseUUIDPipe) chatId: string,
    @Query() getMessagesDto: GetMessagesDto,
    @CurrentUser() currentUser: any,
  ) {
    return this.chatService.getMessages(
      chatId,
      currentUser.userId,
      getMessagesDto,
    );
  }

  @Post(':chatId/read')
  async markAsRead(
    @Param('chatId', ParseUUIDPipe) chatId: string,
    @Query('messageId') messageId?: string,
    @CurrentUser() currentUser: any,
  ) {
    return this.chatService.markAsRead(chatId, currentUser.userId, messageId);
  }
}
