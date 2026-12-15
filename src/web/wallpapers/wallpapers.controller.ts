import {
  BadRequestException,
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
import { GetWallpaperDto } from './dto/getWallpaper.dto';
import { SkipThrottle, Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { AuthGuard } from '../auth/auth.guard';
import { FileInterceptor } from '@nestjs/platform-express';
import { UploadDto } from './dto/upload.dto';
import type {} from 'multer';
import { WallpaperService } from '../../wallpapers/wallpaper.service';
import { AddToFavouriteDto } from '../../wallpapers/dtos/favourite.dto';
import { SaveDownloadDto } from '../../wallpapers/dtos/saveDownload.dto';
import { ReportDto } from '../../reports/dtos/report.dto';
import { ReportsService } from '../../reports/reports.service';

@Controller('wallpaper')
export class WallpapersController {
  constructor(
    private wallpaperService: WallpaperService,
    private reportService: ReportsService,
  ) {}

  @Get()
  @SkipThrottle()
  async getWallpapers(@Query() pexelsQueryDto: GetWallpaperDto) {
    console.log(pexelsQueryDto);
    return this.wallpaperService.getWallpapers(pexelsQueryDto);
  }

  @Get('favourites')
  @SkipThrottle()
  @UseGuards(AuthGuard)
  async getFavouriteWallpapers(
    @Req() request: Request,
    @Query('page') page: number,
    @Query('limit') limit: number,
  ) {
    console.log('GET FAVOURITES HIT ');
    console.log('USER ID IN WHILE GETTING FAVOURITES', request.user.userId);
    return this.wallpaperService.getFavourites(
      request.user.userId,
      page,
      limit,
    );
  }

  @Delete('unfavourite/:id')
  @UseGuards(AuthGuard)
  @SkipThrottle()
  async deleteFavourite(
    @Req() request: Request,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.wallpaperService.removeFromFavourites(request.user.userId, id);
  }

  @Post()
  @UseGuards(AuthGuard)
  @SkipThrottle()
  async addToFavourite(
    @Req() request: Request,
    @Body() favouriteDto: AddToFavouriteDto,
  ) {
    return this.wallpaperService.favouriteWallpaper(
      request.user.userId,
      favouriteDto,
    );
  }

  @UseGuards(AuthGuard)
  @Get('community')
  async getCommunityWallpapers(
    @Query('page') page: string,
    @Query('limit') limit: string,
  ) {
    console.log('REACHED GET COMMUNITY');

    return this.wallpaperService.getCommunityWallpapers(
      Number(page) || 1,
      Number(limit) || 10,
    );
  }

  @UseGuards(AuthGuard)
  @Post('like/:id')
  async likePost(@Param('id', ParseIntPipe) id: number, @Req() req: Request) {
    return this.wallpaperService.likePost(id, req.user.userId);
  }

  @Delete('unlike/:id')
  @UseGuards(AuthGuard)
  async unlike(@Req() req: Request, @Param('id', ParseIntPipe) id: number) {
    console.log('UNLIKE ROUTE HIT:', id);
    return this.wallpaperService.unlikePost(id, req.user.userId);
  }

  @UseGuards(AuthGuard)
  @Post('liked')
  @SkipThrottle()
  async getLikedWallpaperIds(
    @Req() req: Request,
    @Body('ids') wallpaperIds: number[],
  ) {
    return this.wallpaperService.getLikedCommunityWallpaperIds(
      req.user.userId,
      wallpaperIds,
    );
  }

  @UseGuards(AuthGuard)
  @SkipThrottle()
  @Post('favourite-ids')
  async getFavouriteIds(@Req() req: Request, @Body('ids') ids: number[]) {
    console.log('IDS RECIEVED ', ids);
    return this.wallpaperService.getFavouriteIds(req.user.userId, ids);
  }

  @Post('generate')
  @UseGuards(AuthGuard)
  async generateWallpaper(@Req() req: Request, @Body('prompt') prompt: string) {
    return this.wallpaperService.generateImage(req.user.userId, prompt);
  }

  @UseGuards(AuthGuard)
  @Post('save-download')
  @SkipThrottle()
  async saveDownload(@Req() request: Request, @Body() dto: SaveDownloadDto) {
    return this.wallpaperService.saveDownloadRecord(request.user.userId, dto);
  }

  @UseGuards(AuthGuard)
  @SkipThrottle()
  @Delete('post/:id')
  async deletePost(
    @Req() requets: Request,
    @Param('id', ParseIntPipe) postId: number,
  ) {
    return this.wallpaperService.deletePost(requets.user.userId, postId);
  }

  @Get('profile')
  @UseGuards(AuthGuard)
  @SkipThrottle()
  async getProfile(@Req() request: Request) {
    console.log('PROFILE ID RECEIVED', request.user.userId);
    return this.wallpaperService.getUserProfile(request.user.userId);
  }

  @Get('notification')
  @UseGuards(AuthGuard)
  async getNotification(
    @Req() req: Request,
    @Query('page') page: number,
    @Query('limit') limit: number,
  ) {
    return this.wallpaperService.getUserNotification(
      req.user.userId,
      page,
      limit,
    );
  }

  @Post('upload')
  @Throttle({
    default: {
      limit: 1,
      ttl: 60000,
    },
  })
  @UseGuards(AuthGuard)
  @SkipThrottle()
  @UseInterceptors(
    FileInterceptor('image', {
      limits: {
        fileSize: 5 * 1024 * 1024,
      },
    }),
  )
  async uploadWallpaper(
    @UploadedFile() image: Express.Multer.File,
    @Body() uploadDto: UploadDto,
    @Req() req: Request,
  ) {
    console.log('UPLOAD CONTROLLER HIT');
    console.log('IMAGE:', image);
    console.log('BODY:', uploadDto);
    console.log('USER:', req.user);

    return this.wallpaperService.uploadWallpaper(
      image,
      uploadDto,
      req.user.userId,
    );
  }

  @UseGuards(AuthGuard)
  @SkipThrottle()
  @Post('report')
  async reportPost(@Req() req: Request, @Body() dto: ReportDto) {
    return this.reportService.reportPost(dto, req.user.userId);
  }

  @UseGuards(AuthGuard)
  @SkipThrottle()
  @Get('downloads')
  async getDownloads(
    @Req() req: Request,
    @Query('page') page: string,
    @Query('limit') limit: string,
  ) {
    return this.wallpaperService.getDownloads(
      req.user.userId,
      Number(page),
      Number(limit),
    );
  }

  @Get('me')
  @UseGuards(AuthGuard)
  async getMe(@Req() req: Request) {
    return this.wallpaperService.me(req.user.userId);
  }
}
