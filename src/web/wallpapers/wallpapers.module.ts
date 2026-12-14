import { Module } from '@nestjs/common';
import { WallpapersController } from './wallpapers.controller';
import { HttpModule } from '@nestjs/axios';
import { AuthGuard } from '../auth/auth.guard';
import { AuthModule } from '../auth/auth.module';
import { CloudinaryModule } from '../../cloudinary/cloudinary.module';
import { WallpaperService } from '../../wallpapers/wallpaper.service';
import { ReportsModule } from '../../reports/reports.module';
import { AdminController } from '../admin.controller';
import { ReportsService } from '../../reports/reports.service';
import { AdminService } from '../../admin/admin.service';

@Module({
  controllers: [WallpapersController, AdminController],
  providers: [WallpaperService, AuthGuard, AdminService],
  imports: [HttpModule, AuthModule, CloudinaryModule, ReportsModule],
})
export class WallpapersModule {}
