import { IsInt, IsOptional, IsString } from 'class-validator';
import { Transform } from 'class-transformer';

export class CreateMessageDto {
  @Transform(({ value }) => parseInt(value))
  @IsInt()
  senderId: number;

  @Transform(({ value }) => parseInt(value))
  @IsInt()
  receiverId: number;

  @Transform(({ value }) => parseInt(value))
  @IsInt()
  chatId: number;

  @IsOptional()
  @IsString()
  content?: string;

  @IsOptional()
  image?: string;
}
