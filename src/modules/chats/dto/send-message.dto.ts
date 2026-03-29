import { IsString, IsEnum, IsOptional, IsURL, MaxLength } from 'class-validator';
import { MessageType } from '../../entities/message.entity';

export class SendMessageDto {
  @IsString()
  @MaxLength(5000)
  content: string;

  @IsEnum(MessageType)
  @IsOptional()
  messageType?: MessageType;

  @IsURL()
  @IsOptional()
  fileUrl?: string;

  @IsString()
  @IsOptional()
  fileName?: string;

  @IsOptional()
  fileSize?: number;

  @IsString()
  @IsOptional()
  mimeType?: string;
}
