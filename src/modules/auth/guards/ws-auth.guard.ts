import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import { WsException } from '@nestjs/websockets';
import { AuthService } from '../auth.service';

@Injectable()
export class WsAuthGuard implements CanActivate {
  constructor(private authService: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const client = context.switchToWs().getClient();

    const token = client.handshake.auth.token || client.handshake.headers.authorization?.split(' ')[1];

    if (!token) {
      throw new WsException('Unauthorized');
    }

    try {
      // Verify JWT token
      const jwt = require('jsonwebtoken');
      const payload = jwt.verify(
        token,
        process.env.JWT_SECRET || 'your-secret-key',
      );

      const user = await this.authService.validateUser(payload.sub);
      if (!user) {
        throw new WsException('User not found');
      }

      // Attach user to client
      client.user = user;
      return true;
    } catch (error) {
      throw new WsException('Invalid token');
    }
  }
}
