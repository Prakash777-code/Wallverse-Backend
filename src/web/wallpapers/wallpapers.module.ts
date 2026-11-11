import { Module } from '@nestjs/common';
import { WallpapersController } from './wallpapers.controller';
import { HttpModule } from '@nestjs/axios';
import { AuthGuard } from '../auth/auth.guard';
import { AuthModule } from '../auth/auth.module';
import { CloudinaryModule } from '../../cloudinary/cloudinary.module';
import { WallpaperService } from '../../wallpapers/wallpaper.service';

@Module({
  controllers: [WallpapersController],
  providers: [WallpaperService, AuthGuard],
  imports: [HttpModule, AuthModule, CloudinaryModule],
})
export class WallpapersModule {}
