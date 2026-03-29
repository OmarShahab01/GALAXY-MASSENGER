import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  UseGuards,
  NotFoundException,
} from '@nestjs/common';
import { UsersService } from './users.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { UserDto } from './dto/user.dto';

@Controller('users')
@UseGuards(JwtAuthGuard)
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get(':id')
  async getProfile(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() currentUser: any,
  ) {
    if (id !== currentUser.userId) {
      throw new NotFoundException('User not found');
    }

    return this.usersService.getProfile(id);
  }

  @Get('search/:username')
  async searchByUsername(
    @Param('username') username: string,
    @CurrentUser() currentUser: any,
  ) {
    return this.usersService.searchByUsername(username, currentUser.userId);
  }
}
