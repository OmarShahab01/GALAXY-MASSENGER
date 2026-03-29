import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { Repository } from 'typeorm';
import { UserEntity } from '../../entities/user.entity';
import { RefreshTokenEntity } from '../../entities/refresh-token.entity';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(UserEntity)
    private usersRepository: Repository<UserEntity>,
    @InjectRepository(RefreshTokenEntity)
    private refreshTokenRepository: Repository<RefreshTokenEntity>,
    private jwtService: JwtService,
  ) {}

  async register(registerDto: RegisterDto): Promise<{
    user: UserEntity;
    accessToken: string;
    refreshToken: string;
  }> {
    const existingUser = await this.usersRepository.findOne({
      where: [
        { email: registerDto.email },
        { username: registerDto.username },
      ],
    });

    if (existingUser) {
      throw new UnauthorizedException('User already exists');
    }

    const hashedPassword = await bcrypt.hash(registerDto.password, 12);

    const user = this.usersRepository.create({
      email: registerDto.email,
      username: registerDto.username,
      password: hashedPassword,
      firstName: registerDto.firstName || null,
      lastName: registerDto.lastName || null,
    });

    await this.usersRepository.save(user);

    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(
        { sub: user.id, email: user.email, username: user.username },
        { secret: process.env.JWT_SECRET, expiresIn: '15m' },
      ),
      this.jwtService.signAsync(
        { sub: user.id, type: 'refresh' },
        { secret: process.env.JWT_REFRESH_SECRET, expiresIn: '7d' },
      ),
    ]);

    const tokenHash = await bcrypt.hash(refreshToken, 12);
    await this.refreshTokenRepository.save({
      userId: user.id,
      tokenHash,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    });

    // Remove password from response
    const { password: _, ...userWithoutPassword } = user;

    return {
      user: userWithoutPassword,
      accessToken,
      refreshToken,
    };
  }

  async login(loginDto: LoginDto): Promise<{
    user: UserEntity;
    accessToken: string;
    refreshToken: string;
  }> {
    const user = await this.usersRepository.findOne({
      where: { email: loginDto.email },
      select: ['id', 'email', 'username', 'password', 'firstName', 'lastName'],
    });

    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const validPassword = await bcrypt.compare(
      loginDto.password,
      user.password,
    );

    if (!validPassword) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(
        { sub: user.id, email: user.email, username: user.username },
        { secret: process.env.JWT_SECRET, expiresIn: '15m' },
      ),
      this.jwtService.signAsync(
        { sub: user.id, type: 'refresh' },
        { secret: process.env.JWT_REFRESH_SECRET, expiresIn: '7d' },
      ),
    ]);

    const tokenHash = await bcrypt.hash(refreshToken, 12);
    await this.refreshTokenRepository.save({
      userId: user.id,
      tokenHash,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    });

    const { password: _, ...userWithoutPassword } = user;

    return {
      user: userWithoutPassword,
      accessToken,
      refreshToken,
    };
  }

  async refreshToken(refreshToken: string): Promise<{
    accessToken: string;
    refreshToken: string;
  }> {
    try {
      const payload = this.jwtService.verify(refreshToken, {
        secret: process.env.JWT_REFRESH_SECRET,
      }) as any;

      if (payload.type !== 'refresh') {
        throw new UnauthorizedException('Invalid refresh token');
      }

      const storedHash = await this.refreshTokenRepository
        .createQueryBuilder('token')
        .select('token.tokenHash')
        .where('token.userId = :userId', { userId: payload.sub })
        .andWhere('token.revoked = :revoked', { revoked: false })
        .orderBy('token.created_at', 'DESC')
        .limit(1)
        .getOne();

      if (!storedHash) {
        throw new UnauthorizedException('Invalid refresh token');
      }

      const valid = await bcrypt.compare(refreshToken, storedHash.tokenHash);
      if (!valid) {
        throw new UnauthorizedException('Invalid refresh token');
      }

      // Revoke old token
      await this.refreshTokenRepository
        .createQueryBuilder()
        .update(RefreshTokenEntity)
        .set({ revoked: true })
        .where('tokenHash = :hash', { hash: storedHash.tokenHash })
        .execute();

      const user = await this.usersRepository.findOneBy({
        id: payload.sub,
      });

      if (!user) {
        throw new UnauthorizedException('User not found');
      }

      const [newAccessToken, newRefreshToken] = await Promise.all([
        this.jwtService.signAsync(
          { sub: user.id, email: user.email, username: user.username },
          { secret: process.env.JWT_SECRET, expiresIn: '15m' },
        ),
        this.jwtService.signAsync(
          { sub: user.id, type: 'refresh' },
          { secret: process.env.JWT_REFRESH_SECRET, expiresIn: '7d' },
        ),
      ]);

      const newTokenHash = await bcrypt.hash(newRefreshToken, 12);
      await this.refreshTokenRepository.save({
        userId: user.id,
        tokenHash: newTokenHash,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      });

      return {
        accessToken: newAccessToken,
        refreshToken: newRefreshToken,
      };
    } catch (error) {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }
  }

  async validateUser(userId: string): Promise<UserEntity | null> {
    return this.usersRepository.findOneBy({ id: userId });
  }
}
