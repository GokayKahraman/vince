import { IsOptional, IsString, IsUrl, MaxLength, MinLength } from 'class-validator';

export class CreateServerDto {
  @IsString()
  @MinLength(2, { message: 'Server name must be at least 2 characters' })
  @MaxLength(80)
  name!: string;

  @IsOptional()
  @IsUrl()
  @MaxLength(2048)
  imageUrl?: string;
}
