import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UserEntity } from '../../entities/user.entity';
import { UserDto } from './dto/user.dto';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(UserEntity)
    private usersRepository: Repository<UserEntity>,
  ) {}

  async getProfile(userId: string): Promise<UserDto> {
    const user = await this.usersRepository.findOneBy({ id: userId });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return this.toDto(user);
  }

  async searchByUsername(
    username: string,
    excludeUserId: string,
  ): Promise<UserDto[]> {
    const users = await this.usersRepository
      .createQueryBuilder('user')
      .where('user.username ILIKE :username', { username: `%${username}%` })
      .andWhere('user.id != :excludeUserId', { excludeUserId })
      .limit(20)
      .getMany();

    return users.map((user) => this.toDto(user));
  }

  async updateOnlineStatus(userId: string, isOnline: boolean): Promise<void> {
    await this.usersRepository
      .createQueryBuilder()
      .update(UserEntity)
      .set({
        isOnline,
        lastSeen: isOnline ? null : new Date(),
      })
      .where('id = :id', { id: userId })
      .execute();
  }

  async findByIds(userIds: string[]): Promise<UserEntity[]> {
    return this.usersRepository.findByIds(userIds);
  }

  async getUserIdsByUsernames(usernames: string[]): Promise<string[]> {
    const users = await this.usersRepository
      .createQueryBuilder('user')
      .select('user.id')
      .where('user.username IN (:...usernames)', { usernames })
      .getMany();

    return users.map((user) => user.id);
  }

  private toDto(user: UserEntity): UserDto {
    const dto = new UserDto();
    dto.id = user.id;
    dto.email = user.email;
    dto.username = user.username;
    dto.firstName = user.firstName;
    dto.lastName = user.lastName;
    dto.avatarUrl = user.avatarUrl;
    dto.isOnline = user.isOnline;
    dto.lastSeen = user.lastSeen;
    dto.createdAt = user.createdAt;
    dto.updatedAt = user.updatedAt;
    return dto;
  }
}
