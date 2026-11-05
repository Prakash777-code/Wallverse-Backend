import { ReportCategory } from '@prisma/client';
import { IsEnum, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class ReportDto {
  @IsString()
  @IsNotEmpty()
  postId!: string;

  @IsString()
  @IsNotEmpty()
  @IsEnum(ReportCategory, {
    message: 'Invalid report category',
  })
  category!: string;

  @IsString()
  @IsOptional()
  description!: string;
}
