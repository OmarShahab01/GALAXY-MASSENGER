import { IsString, IsArray, Min, IsNotEmpty, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';

export class CreateChatDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ParticipantDto)
  participants: ParticipantDto[];
}

export class ParticipantDto {
  @IsString()
  userId: string;

  @IsNotEmpty()
  @IsString()
  role?: string;
}
