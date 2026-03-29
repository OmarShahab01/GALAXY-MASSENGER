import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  ConnectedSocket,
  MessageBody,
  Send,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { AuthService } from '../auth/auth.service';
import { ChatService } from '../chats/chat.service';
import { UsersService } from '../users/users.service';
import { RedisPubSub } from './redis-pubsub.service';
import { JwtService } from '@nestjs/jwt';

interface AuthenticatedSocket extends Socket {
  userId: string;
  user: any;
}

@WebSocketGateway({
  cors: {
    origin: '*',
    credentials: true,
  },
  transports: ['websocket', 'polling'],
  namespace: '/ws',
})
export class ChatGateway
  implements OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server: Server;

  constructor(
    private authService: AuthService,
    private chatService: ChatService,
    private usersService: UsersService,
    private redisPubSub: RedisPubSub,
    private jwtService: JwtService,
  ) {}

  async handleConnection(client: AuthenticatedSocket) {
    try {
      const token =
        client.handshake.auth.token || client.handshake.headers.authorization?.split(' ')[1];

      if (!token) {
        client.disconnect(true);
        return;
      }

      // JwtService.verify uses the configured secret automatically
      const payload = this.jwtService.verify(token);

      const user = await this.authService.validateUser(payload.sub);
      if (!user) {
        client.disconnect(true);
        return;
      }

      client.userId = user.id;
      client.user = user;

      // Store user connection in Redis
      await this.redisPubSub.setUserOnline(user.id, client.id);
      await this.usersService.updateOnlineStatus(user.id, true);

      // Join user's personal room for direct messages
      client.join(user.id);

      // Get user's chats and join them
      const userChats = await this.chatService.getUserChats(user.id);
      for (const chat of userChats) {
        client.join(chat.id);
      }

      // Notify friends about online status
      this.broadcastPresence(user.id, true);
    } catch (error) {
      client.disconnect(true);
    }
  }

  async handleDisconnect(client: AuthenticatedSocket) {
    if (client.userId) {
      await this.redisPubSub.removeUserConnection(client.userId, client.id);
      const hasOtherConnections = await this.redisPubSub.hasUserConnections(
        client.userId,
      );

      if (!hasOtherConnections) {
        await this.usersService.updateOnlineStatus(client.userId, false);
        this.broadcastPresence(client.userId, false);
      }
    }
  }

  @SubscribeMessage('join-chat')
  async joinChat(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() { chatId }: { chatId: string },
  ) {
    const chat = await this.chatService.getChat(chatId, client.userId);
    if (!chat) {
      return { error: 'Chat not found or access denied' };
    }

    client.join(chatId);
    return { success: true, chatId };
  }

  @SubscribeMessage('leave-chat')
  async leaveChat(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() { chatId }: { chatId: string },
  ) {
    client.leave(chatId);
    return { success: true, chatId };
  }

  @SubscribeMessage('send-message')
  async sendMessage(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() data: { chatId: string; content: string },
  ) {
    try {
      const message = await this.chatService.sendMessage(
        data.chatId,
        client.userId,
        {
          content: data.content,
          messageType: 'text',
        },
      );

      // Broadcast to all participants in the chat room
      this.server.to(data.chatId).emit('new-message', message);

      // Also emit to sender
      client.emit('message-sent', message);

      return message;
    } catch (error) {
      return { error: error.message };
    }
  }

  @SubscribeMessage('typing-start')
  async typingStart(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() { chatId }: { chatId: string },
  ) {
    // Check if user is member of chat
    const chat = await this.chatService.getChat(chatId, client.userId);
    if (!chat) {
      return { error: 'Chat not found' };
    }

    // Broadcast typing indicator to other participants
    client.to(chatId).emit('typing-start', {
      chatId,
      userId: client.userId,
      username: client.user.username,
    });

    return { success: true };
  }

  @SubscribeMessage('typing-stop')
  async typingStop(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() { chatId }: { chatId: string },
  ) {
    client.to(chatId).emit('typing-stop', {
      chatId,
      userId: client.userId,
    });

    return { success: true };
  }

  @SubscribeMessage('mark-read')
  async markAsRead(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() { chatId, messageId }: { chatId: string; messageId?: string },
  ) {
    try {
      const result = await this.chatService.markAsRead(
        chatId,
        client.userId,
        messageId,
      );

      client.to(chatId).emit('messages-read', {
        chatId,
        userId: client.userId,
        messageId,
      });

      return result;
    } catch (error) {
      return { error: error.message };
    }
  }

  private broadcastPresence(userId: string, isOnline: boolean) {
    const event = isOnline ? 'user-online' : 'user-offline';
    const payload = { userId, isOnline };

    // Broadcast to all clients
    this.server.emit(event, payload);
  }
}
