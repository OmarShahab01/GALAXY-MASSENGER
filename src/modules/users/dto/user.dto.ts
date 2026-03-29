import { Expose } from 'class-transformer';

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

  @Expose()
  createdAt: Date;

  @Expose()
  updatedAt: Date;
}
