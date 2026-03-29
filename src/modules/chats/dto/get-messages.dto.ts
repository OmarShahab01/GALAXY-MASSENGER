import { IsInt, Min, IsOptional } from 'class-validator';

export class GetMessagesDto {
  @IsOptional()
  @IsInt()
  @Min(1)
  limit?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  offset?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  before?: number;

  @IsOptional()
  messageId?: string;
}
