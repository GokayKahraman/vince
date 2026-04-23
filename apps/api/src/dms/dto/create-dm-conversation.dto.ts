import { IsString, MinLength } from 'class-validator';

export class CreateDmConversationDto {
  @IsString()
  @MinLength(1)
  userId!: string;
}
