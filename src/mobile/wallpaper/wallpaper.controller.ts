import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { GetWallpaperDto } from '../../wallpapers/dtos/getWallpaper.dto';
import { AuthGuard } from '@nestjs/passport';
import { SkipThrottle, Throttle } from '@nestjs/throttler';
import type { AuthRequest } from '../authRequest';
import { AddToFavouriteDto } from '../../wallpapers/dtos/favourite.dto';
import { FileInterceptor } from '@nestjs/platform-express';
import { MobileUploadDto } from '../../wallpapers/dtos/upload.dto';
import { WallpaperService } from '../../wallpapers/wallpaper.service';
import { SaveDownloadDto } from '../../wallpapers/dtos/saveDownload.dto';

@Controller('mobile/wallpaper')
@UseGuards(AuthGuard('jwt'))
export class MobileWallpaperController {
  constructor(private wallpaperService: WallpaperService) {}

  @Get()
  @SkipThrottle()
  async getWallpapers(
    @Query() pexelsQueryDto: GetWallpaperDto,
    @Req() request: AuthRequest,
  ) {
    console.log('GET WALLPAPER HIT');
    return this.wallpaperService.getWallpapers(pexelsQueryDto);
  }

  @Get('favourites')
  @SkipThrottle()
  async getFavourites(
    @Req() request: AuthRequest,
    @Query('page') page: string,
    @Query('limit') limit: string,
  ) {
    return this.wallpaperService.getFavourites(
      request.user.userId,
      Number(page),
      Number(limit),
    );
  }

  @Post('favourite')
  @SkipThrottle()
  async favouriteWallpaper(
    @Req() request: AuthRequest,
    @Body() favouriteDto: AddToFavouriteDto,
  ) {
    return this.wallpaperService.favouriteWallpaper(
      request.user.userId,
      favouriteDto,
    );
  }

  @Delete(':id')
  @SkipThrottle()
  async deleteWallpaper(
    @Req() request: AuthRequest,
    @Param('id', ParseIntPipe) wallpaperId: number,
  ) {
    return this.wallpaperService.removeFromFavourites(
      request.user.userId,
      wallpaperId,
    );
  }

  @Get('community')
  @SkipThrottle()
  async getCommunityWallpapers(
    @Query('page') page: string,
    @Query('limit') limit: string,
    @Req() request: AuthRequest,
  ) {
    return this.wallpaperService.getCommunityWallpapers(
      Number(page),
      Number(limit),
    );
  }

  @Post('generate')
  @Throttle({
    default: {
      limit: 5,
      ttl: 60000,
    },
  })
  async generateImage(
    @Req() request: AuthRequest,
    @Body('prompt') prompt: string,
  ) {
    return this.wallpaperService.generateImage(request.user.userId, prompt);
  }

  @Post('upload')
  @Throttle({
    default: {
      limit: 4,
      ttl: 60000,
    },
  })
  @UseInterceptors(
    FileInterceptor('image', {
      limits: {
        fileSize: 3 * 1024 * 1024,
      },
    }),
  )
  async uploadWallpaper(
    @UploadedFile() image: Express.Multer.File,
    @Body() uploadDto: MobileUploadDto,
    @Req() req: AuthRequest,
  ) {
    return this.wallpaperService.uploadWallpaper(
      image,
      uploadDto,
      req.user.userId,
    );
  }

  @Get('profile')
  async getUserProfile(@Req() request: AuthRequest) {
    return this.wallpaperService.getUserProfile(request.user.userId);
  }

  @Delete('post/:id')
  @Throttle({
    default: {
      limit: 5,
      ttl: 60000,
    },
  })
  async deletePost(
    @Req() request: AuthRequest,
    @Param('id', ParseIntPipe) postId: number,
  ) {
    return this.wallpaperService.deletePost(request.user.userId, postId);
  }

  @Post('like/:id')
  @SkipThrottle()
  async likePost(
    @Req() requets: AuthRequest,
    @Param('id', ParseIntPipe) postId: number,
  ) {
    return this.wallpaperService.likePost(postId, requets.user.userId);
  }

  @Post('unlike/:id')
  @SkipThrottle()
  async unlikePost(
    @Req() requets: AuthRequest,
    @Param('id', ParseIntPipe) postId: number,
  ) {
    return this.wallpaperService.unlikePost(postId, requets.user.userId);
  }

  @Get('notification')
  async getUserNotification(
    @Query('page') page: string,
    @Query('limit') limit: string,
    @Req() request: AuthRequest,
  ) {
    return this.wallpaperService.getUserNotification(
      request.user.userId,
      Number(page),
      Number(limit),
    );
  }

  @Post('favourites/id')
  async getFavouriteIds(
    @Req() request: AuthRequest,
    @Body('ids') wallpaperIds: number[],
  ) {
    return this.wallpaperService.getFavouriteIds(
      request.user.userId,
      wallpaperIds,
    );
  }

  @Post('community/:id')
  async getLikedCommunityWallpaperIds(
    @Req() request: AuthRequest,
    @Body('ids') wallpaperId: number[],
  ) {
    return this.wallpaperService.getLikedCommunityWallpaperIds(
      request.user.userId,
      wallpaperId,
    );
  }

  @Get('downloads')
  @SkipThrottle()
  async getDownloads(
    @Req() req: AuthRequest,
    @Query('page') page: number,
    @Query('limit') limit: number,
  ) {
    return this.wallpaperService.getDownloads(req.user.userId, page, limit);
  }

  @Post('save-download')
  async saveDownloads(@Req() req: AuthRequest, @Body() dto: SaveDownloadDto) {
    console.log('SAVE HIT ', dto);
    return this.wallpaperService.saveDownloadRecord(req.user.userId, dto);
  }
}
