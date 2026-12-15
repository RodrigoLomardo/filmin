import { IsOptional, IsString, MaxLength } from 'class-validator';

export class SearchProfilesQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;
}
