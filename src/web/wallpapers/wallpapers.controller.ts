import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  Param,
  ParseIntPipe,
  Post,
  Query,
  Req,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { GetWallpaperDto } from './dto/getWallpaper.dto';
import { SkipThrottle, Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { AuthGuard } from '../auth/auth.guard';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import type { Cache } from 'cache-manager';
import { DeleteDownloadDto } from './dto/deleteDownload.dto';
import { FileInterceptor } from '@nestjs/platform-express';
import { UploadDto } from './dto/upload.dto';
import type {} from 'multer';
import { WallpaperService } from '../../wallpapers/wallpaper.service';
import { PassThrough } from 'stream';
import { AddToFavouriteDto } from '../../wallpapers/dtos/favourite.dto';

@Controller('wallpaper')
export class WallpapersController {
  constructor(
    private wallpaperService: WallpaperService,
    @Inject(CACHE_MANAGER) private cacheManager: Cache,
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
    console.log(request.user.userId);
    return this.wallpaperService.getFavourites(
      request.user.userId,
      page,
      limit,
    );
  }

  @Delete(':id')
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

  /*   @Get('download')
  @UseGuards(AuthGuard)
  async downloadImage(
    @Query('url') url: string,
    @Query('wallpaperId') wallpaperId: string,
    @Query('photographer') photographer: string,
    @Res() response: Response,
    @Req() request: Request,
  ) {
    console.log('Reached download controller');
    console.log('URL:', url);
    console.log('USER:', request.user);
    console.log('Wallpaper ID:', wallpaperId);
    console.log('Photographer:', photographer);
    console.log('Reached download controller');

    const image = await this.wallpaperService.downloadImage(url);

    await this.cacheManager.del(`downloads:${request.user.userId}`);

    await this.wallpaperService.createDownload(
      request.user.userId,
      url,
      wallpaperId,
      photographer,
    );

    await this.cacheManager.del(`profile:${request.user.userId}`);

    console.log('Created download record');

    response.set({
      'Content-Type': 'image/jpeg',
      'Content-Disposition': 'attachment; filename="wallverse.jpg"',
    });

    response.send(image);
  } */

  /* @Get('downloaded')
  @UseGuards(AuthGuard)
  async getDownloads(@Req() request: Request) {
    console.log('Reached download');
    return this.wallpaperService.getDownloads(request.user.userId);
  } */

  /*  @Delete('download')
  @UseGuards(AuthGuard)
  async removeDownloadImage(
    @Req() request: Request,
    @Body() dto: DeleteDownloadDto,
  ) {
    await this.cacheManager.del(`downloads:${request.user.userId}`);
    return this.wallpaperService.removeDownloadImage(
      request.user.userId,
      dto.wallpaperId,
      dto.imageUrl,
    );
  } */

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

  /* @Get('uploaded')
  @UseGuards(AuthGuard)
  async getAllUploadedWallpapers() {
    return this.wallpaperService.getAllUploadedWallpapers();
  } */

  /*  @Delete('upload/:id')
  @UseGuards(AuthGuard)
  async deleteUpload(
    @Param('id', ParseIntPipe) wallpaperId: number,
    @Req() request: Request,
  ) {
    console.log('Reached delete function');
    console.log('WallpaperId: ', wallpaperId);
    console.log('UserId: ', request.user.userId);
    return this.wallpaperService.deleteUpload(request.user.userId, wallpaperId);
  } */
}
