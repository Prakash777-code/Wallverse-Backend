import { IsNotEmpty, IsNumber,  IsString } from 'class-validator';

export class SaveDownloadDto {
  @IsNumber()
  @IsNotEmpty()
  wallpaperId!: number;

  @IsString()
  @IsNotEmpty()
  imageUrl!: string;

  @IsString()
  @IsNotEmpty()
  photographer!: string;
}
