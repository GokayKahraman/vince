import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class SearchUsersDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(32)
  q?: string;
}
