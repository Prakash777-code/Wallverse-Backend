import {
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { GetWallpaperDto } from './dtos/getWallpaper.dto';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import type { Cache } from 'cache-manager';
import { AddToFavouriteDto } from './dtos/favourite.dto';
import { createHash } from 'node:crypto';
import { MobileUploadDto } from './dtos/upload.dto';
import { Prisma } from '@prisma/client';
import { CloudinaryService } from '../cloudinary/cloudinary.service';
import { PrismaService } from '../prisma/prisma.service';
import { SaveDownloadDto } from './dtos/saveDownload.dto';
import { v2 as cloudinary } from 'cloudinary';

@Injectable()
export class WallpaperService {
  constructor(
    private prisma: PrismaService,
    @Inject(CACHE_MANAGER) private cacheManager: Cache,
    private cloudinaryService: CloudinaryService,
  ) {}

  async getWallpapers(pexelsQueryDto: GetWallpaperDto) {
    const { device, query, page = 1, perPage = 16 } = pexelsQueryDto;
    if (!query) {
      throw new BadRequestException('Query is empty');
    }
    if (!device) {
      throw new BadRequestException('Device is required');
    }
    if (page < 1 || perPage < 1) {
      throw new BadRequestException(
        'Page number and limit must be greater than 0',
      );
    }
    if (device !== 'mobile' && device !== 'web') {
      throw new BadRequestException('Unsupported device');
    }
    const key = `wallpapers:device:${device}:query${query}:page:${page}:limit:${perPage}`;
    const cachedData = await this.cacheManager.get(key);
    if (cachedData) {
      return {
        source: 'Cache',
        data: cachedData,
      };
    }
    const normalizeQuery = query.toLowerCase().trim();
    const apiKey = process.env.WALLHAVEN_API_KEY?.trim();
    let result;
    try {
      result = await fetch(
        `https://api.pexels.com/v1/search?query=${encodeURIComponent(normalizeQuery)}&per_page=16&page=${page}`,
        {
          headers: {
            Authorization: process.env.PEXELS_API_KEY!,
          },
        },
      );
    } catch (e) {
      console.log('WALLPAPER API ERROR', e);
      return;
    }
    const data = await result.json();
    const totalResults = data.total_results;
    const wallpapers = data.photos.map((wallpaper: any) => ({
      wallpaperId: wallpaper.id,
      imageUrl: wallpaper.src.landscape,
      photographer: wallpaper.photographer,
    }));
    const mobileWallpapers = data.photos.map((wallpaper: any) => ({
      wallpaperId: wallpaper.id,
      imageUrl: wallpaper.src.portrait,
      photographer: wallpaper.photographer,
    }));
    const mobileRes = {
      data: mobileWallpapers,
      totalResults: totalResults,
    };
    const webRes = {
      data: wallpapers,
      totalResults: totalResults,
    };
    if (device === 'mobile') {
      await this.cacheManager.set(key, mobileRes, 30 * 60 * 10000);
      console.log('GETTING MOBILE WALLPAPERS');
      return {
        success: true,
        data: mobileRes,
        totalResults: totalResults,
      };
    } else if (device === 'web') {
      console.log('GETTING WEB WALLPAPERS');
      await this.cacheManager.set(key, webRes, 30 * 60 * 1000);
      return {
        success: true,
        data: webRes,
      };
    }
  }

  async getFavourites(userId: number, page: number, limit: number) {
    console.log('CALLED GET FAVOURITES');
    if (page < 1 || limit < 1) {
      throw new BadRequestException(
        'Page number and limit must be greater than 0',
      );
    }
    const totalFavourites = await this.prisma.favourites.count({
      where: {
        userId: userId,
      },
    });
    const version =
      (await this.cacheManager.get<number>('favourite-cache')) ?? 1;
    const key = `favourite:v${version}:page:${page}:limit:${limit}:userId:${userId}`;
    const cachedData = await this.cacheManager.get(key);
    if (cachedData) {
      return {
        source: 'Cache',
        data: cachedData,
        totalFavourites: totalFavourites,
      };
    }
    const skip = (page - 1) * limit;
    const favourites = await this.prisma.favourites.findMany({
      skip: skip,
      take: limit,
      where: {
        userId: userId,
      },
      orderBy: {
        created_at: 'desc',
      },
    });
    console.log('DATABASE FAVOURITES:', favourites);
    await this.cacheManager.set(key, favourites);
    return {
      source: 'Database',
      data: favourites,
      totalFavourites: totalFavourites,
    };
  }

  async favouriteWallpaper(userId: number, favouriteDto: AddToFavouriteDto) {
    const { wallpaperId, imageUrl, photographer } = favouriteDto;
    if (!wallpaperId || !imageUrl || !photographer) {
      throw new BadRequestException(
        'Wallpaper id, image url and photographer fields are missing',
      );
    }
    const alreadyFavourite = await this.prisma.favourites.findUnique({
      where: {
        userId_wallpaperId: {
          userId,
          wallpaperId,
        },
      },
    });
    if (alreadyFavourite) {
      throw new ConflictException('Already in favourites');
    }
    try {
      const inserted = await this.prisma.favourites.create({
        data: {
          userId: userId,
          wallpaperId: wallpaperId,
          imageUrl: imageUrl,
          photographer: photographer,
        },
      });
      await this.cacheManager.del(`profile:${userId}`);
      await this.invalidateFavouritesCache();
      return {
        message: 'Saved to favourites',
        data: {
          ...inserted,
          wallpaperId: inserted.wallpaperId.toString(),
        },
      };
    } catch (error) {
      console.log(error);
      throw new Error('Something went wrong');
    }
  }

  async removeFromFavourites(userId: number, wallpaperId: number) {
    if (!wallpaperId) {
      throw new BadRequestException('Wallpaper id is missing');
    }
    const exists = await this.prisma.favourites.findUnique({
      where: {
        userId_wallpaperId: {
          userId: userId,
          wallpaperId: wallpaperId,
        },
      },
    });
    if (!exists) {
      throw new BadRequestException('Wallpaper does not exists');
    }
    await this.prisma.favourites.delete({
      where: {
        userId_wallpaperId: {
          userId: userId,
          wallpaperId: wallpaperId,
        },
      },
    });
    await this.cacheManager.del(`profile:${userId}`);
    await this.invalidateFavouritesCache();
    return {
      message: 'Deleted',
    };
  }

  async getCommunityWallpapers(page: number, limit: number) {
    if (!page || !limit) {
      return new BadRequestException('Page and limit cannot be empty');
    }
    if (page < 1 || limit < 1) {
      throw new BadRequestException('Page and limit cant be less than 1');
    }
    const totalPosts = await this.prisma.uploadedWallpapers.count();
    const version =
      (await this.cacheManager.get<number>('community-cache')) ?? 1;
    const key = `community:v${version}:page${page}:limit${limit}`;
    const cachedData = await this.cacheManager.get(key);
    if (cachedData) {
      return {
        source: 'Cache',
        data: cachedData,
        totalPosts: totalPosts,
      };
    }
    const skip = (page - 1) * limit;
    const res = await this.prisma.uploadedWallpapers.findMany({
      skip: skip,
      take: limit,
      orderBy: {
        createdAt: 'desc',
      },
      select: {
        userId: true,
        id: true,
        imageUrl: true,
        userName: true,
        _count: {
          select: {
            likes: true,
          },
        },
      },
    });
    await this.cacheManager.set(key, res);
    return {
      source: 'Database',
      data: res,
      totalPosts: totalPosts,
    };
  }

  async generateImage(userId: number, prompt: string) {
    if (!prompt?.trim()) {
      return {
        message: 'Prompt is required to generate image',
      };
    }
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    if (
      user.firstGeneration &&
      Date.now() - user.firstGeneration.getTime() >= 24 * 60 * 60 * 1000
    ) {
      await this.prisma.user.updateMany({
        where: {
          id: userId,
        },
        data: {
          aiGenerationLimit: 5,
          firstGeneration: null,
        },
      });
    }
    if (user.aiGenerationLimit == 0) {
      throw new HttpException(
        'AI generation limit reached. Try again after 24 hours.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    const cleanPrompt = prompt.trim();
    const imageUrl =
      `https://gen.pollinations.ai/image/${encodeURIComponent(cleanPrompt)}` +
      `?model=black-forest-labs/flux.1-schnell`;
    const response = await fetch(imageUrl, {
      headers: {
        Authorization: `Bearer ${process.env.POLLINATONS_API_KEY}`,
      },
    });
    if (!response.ok) {
      throw new Error(`Pollinations API error: ${response.status}`);
    }
    await this.prisma.aiGenerated.create({
      data: {
        userId,
        prompt: cleanPrompt,
        imageUrl,
      },
    });
    await this.prisma.user.updateMany({
      where: {
        id: userId,
        firstGeneration: null,
      },
      data: {
        firstGeneration: new Date(),
      },
    });
    await this.prisma.user.updateMany({
      where: {
        id: userId,
        aiGenerationLimit: {
          gt: 0,
        },
      },
      data: {
        aiGenerationLimit: {
          decrement: 1,
        },
      },
    });
    return {
      imageUrl,
    };
  }

  async uploadWallpaper(
    image: Express.Multer.File,
    uploadDto: MobileUploadDto,
    userId: number,
  ) {
    if (!image) {
      return {
        message: 'Image is required',
      };
    }
    if (!uploadDto.title) {
      throw new BadRequestException('Title is required');
    }
    const imageHash = createHash('sha256').update(image.buffer).digest('hex');
    const existing = await this.prisma.uploadedWallpapers.findUnique({
      where: {
        imageHash: imageHash,
      },
    });
    if (existing) {
      throw new ConflictException('This wallpaper has been already uploaded');
    }
    const user = await this.prisma.user.findUnique({
      where: {
        id: userId,
      },
      select: {
        name: true,
      },
    });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    let public_id;
    try {
      const res = await this.cloudinaryService.uploadWallpaper(image);
      public_id = res.public_id;
      await this.prisma.uploadedWallpapers.create({
        data: {
          userId: userId,
          title: uploadDto.title,
          imageUrl: res.secure_url,
          userName: user!.name,
          publicId: res.public_id,
          imageHash: imageHash,
        },
      });
      console.log('PUBLIC ID: ', res.public_id);
      await this.cacheManager.del(`profile:${userId}`);
      const cachedProfile = await this.cacheManager.get(`profile:${userId}`);
      console.log('PROFILE CACHE AFTER DELETE:', cachedProfile);
      await this.invalidateCommunityCache();
    } catch (error) {
      if (public_id) {
        try {
          const del = await cloudinary.uploader.destroy(public_id);
        } catch (deleteError) {
          console.log('COUDINARY DELETE ERROR ', deleteError);
        }
      }
      console.error('Post upload failed:', error);
      throw new InternalServerErrorException(
        'Failed to upload post, please try again',
      );
    }
  }

  async getUserProfile(userId: number) {
    const user = await this.prisma.user.findUnique({
      where: {
        id: userId,
      },
      select: {
        id: true,
        name: true,
        email: true,
        plan: true,
        created_at: true,
        _count: {
          select: {
            favourites: true,
            uploadedWallpapers: true,
            downloads: true,
          },
        },
        uploadedWallpapers: {
          select: {
            id: true,
            imageUrl: true,
            title: true,
          },
          orderBy: {
            createdAt: 'desc',
          },
        },
        aiGenerated: {
          select: {
            prompt: true,
          },
        },
      },
    });
    if (!user) {
      console.log(user, 'Dont exists');
      throw new BadRequestException('User not exists');
    }
    console.log('UPLOADED WALLPAPERS:', user.uploadedWallpapers);
    const profile = {
      userId: user.id,
      name: user.name,
      email: user.email,
      memberSince: user.created_at,
      plan: user.plan,
      totalFavourites: user._count.favourites,
      downloads: user._count.downloads,
      totalUploads: user._count.uploadedWallpapers,
      prompts: user.aiGenerated,
      uploadedWallpapers: user.uploadedWallpapers,
    };
    return {
      source: 'Database',
      data: profile,
    };
  }

  async deletePost(userId: number, postId: number) {
    console.log('REACHED DELETE POST');
    if (!postId) {
      throw new BadRequestException('Post id is missing');
    }
    const exists = await this.prisma.uploadedWallpapers.findUnique({
      where: {
        id_userId: {
          userId: userId,
          id: postId,
        },
      },
    });
    if (!exists) {
      throw new NotFoundException('Post not found');
    }
    await this.prisma.uploadedWallpapers.delete({
      where: {
        id_userId: {
          userId: userId,
          id: postId,
        },
      },
    });
    if (exists.publicId) {
      const result = await cloudinary.uploader.destroy(exists.publicId);
      console.log('DELETE RESULT ', result);
      if (result.result !== 'ok' && result.result !== 'not found') {
        console.log('PUBLIC ID NOT FOUND');
        throw new InternalServerErrorException('Cloudinary deletion failed');
      }
    }
    await this.cacheManager.del(`profile:${userId}`);
    return {
      message: 'Post deleted',
    };
  }

  async likePost(postId: number, userId: number) {
    if (!postId) {
      throw new BadRequestException('Post id is missing');
    }
    const exists = await this.prisma.uploadedWallpapers.findUnique({
      where: {
        id: postId,
      },
      select: {
        userId: true,
        imageUrl: true,
      },
    });
    if (!exists) {
      throw new NotFoundException('Post not found');
    }
    const alreadyLiked = await this.prisma.likes.findUnique({
      where: {
        userId_postId: {
          userId: userId,
          postId: postId,
        },
      },
    });
    if (alreadyLiked) {
      throw new ConflictException('Post already liked');
    }
    try {
      await this.prisma.likes.create({
        data: {
          userId: userId,
          postId: postId,
        },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('Post alredy liked');
      }
    }
    const postOwner = await this.prisma.uploadedWallpapers.findUnique({
      where: {
        id: postId,
      },
    });
    const user = await this.prisma.user.findUnique({
      where: {
        id: userId,
      },
    });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    if (userId !== exists.userId) {
      await this.prisma.notification.create({
        data: {
          ownerId: exists.userId,
          imageUrl: exists.imageUrl,
          postId: postId,
          userName: user.name,
        },
      });
    }
    const likes = await this.prisma.uploadedWallpapers.count({
      where: {
        id: postId,
      },
    });
    await this.invalidateCommunityCache();
    await this.invalidateNotificationCache();
    return {
      message: 'Post liked',
      like: likes,
    };
  }

  async unlikePost(postId: number, userId: number) {
    if (!postId) {
      throw new BadRequestException('Post id is missing');
    }
    const isPost = await this.prisma.uploadedWallpapers.findUnique({
      where: {
        id: postId,
      },
    });
    if (!isPost) {
      console.log('POST DO NOT EXISTS', postId);
      throw new NotFoundException('Post not found');
    }
    const isLiked = await this.prisma.likes.findUnique({
      where: {
        userId_postId: {
          userId: userId,
          postId: postId,
        },
      },
    });
    if (!isLiked) {
      throw new BadRequestException('This post is not liked');
    }
    await this.prisma.likes.delete({
      where: {
        userId_postId: {
          userId: userId,
          postId: postId,
        },
      },
    });
    const senderDetails = await this.prisma.user.findUnique({
      where: {
        id: userId,
      },
    });
    if (!senderDetails) {
      throw new NotFoundException('Sender not found');
    }
    if (userId != isPost.userId) {
      await this.prisma.notification.deleteMany({
        where: {
          ownerId: isPost.userId,
          postId: postId,
          userName: senderDetails.name,
        },
      });
    }
    await this.invalidateCommunityCache();
    await this.invalidateNotificationCache();
    return {
      message: 'Post unliked',
    };
  }

  async getUserNotification(userId: number, page: number, limit: number) {
    if (!page || !limit) {
      throw new BadRequestException('Page and limit are required');
    }
    if (page < 1 || limit < 1) {
      throw new BadRequestException('Page and limit cannot be less than 1');
    }
    const totalNotifications = await this.prisma.notification.count({
      where: {
        ownerId: userId,
      },
    });
    const version =
      (await this.cacheManager.get<number>('notification-cache')) ?? 1;
    const key = `notification:v${version}:userId${userId}:page${page}:limit${limit}`;
    const cachedData = await this.cacheManager.get(key);
    if (cachedData) {
      return {
        source: 'Cache',
        data: cachedData,
        totalNotifications: totalNotifications,
      };
    }
    const skip = (page - 1) * limit;
    const res = await this.prisma.notification.findMany({
      skip: skip,
      take: limit,
      where: {
        ownerId: userId,
      },
      select: {
        id: true,
        ownerId: true,
        imageUrl: true,
        postId: true,
        userName: true,
        created_at: true,
      },
      orderBy: {
        created_at: 'desc',
      },
    });
    await this.cacheManager.set(key, res);
    return {
      source: 'Database',
      data: res,
      totalNotifications: totalNotifications,
    };
  }

  async getFavouriteIds(userId: number, wallpaperIds: number[]) {
    if (!wallpaperIds) {
      return new BadRequestException('Wallpaper ids cannot be empty');
    }
    const ids = await this.prisma.favourites.findMany({
      where: {
        userId: userId,
        wallpaperId: {
          in: wallpaperIds.filter((id) => id != null).map((id) => BigInt(id)),
        },
      },
      select: {
        wallpaperId: true,
      },
    });
    return {
      data: ids.map((id) => Number(id.wallpaperId)),
    };
  }

  async getLikedCommunityWallpaperIds(userId: number, wallpaperIds: number[]) {
    const ids = await this.prisma.likes.findMany({
      where: {
        userId: userId,
        postId: {
          in: wallpaperIds.map((id) => id),
        },
      },
      select: {
        postId: true,
      },
    });
    return {
      success: true,
      data: ids.map((id) => id.postId),
    };
  }

  async saveDownloadRecord(userId: number, saveDownloadDto: SaveDownloadDto) {
    const { wallpaperId, imageUrl, photographer } = saveDownloadDto;
    if (!wallpaperId || !imageUrl || !photographer) {
      throw new BadRequestException(
        'Wallpaper id, image url and photographer cannot be empty',
      );
    }
    const exists = await this.prisma.wallpaperDownload.findFirst({
      where: {
        userId: userId,
        wallpaperId: wallpaperId.toString(),
      },
    });
    if (exists) {
      console.log(exists);
      throw new ConflictException('Record already exists');
    }
    const save = await this.prisma.wallpaperDownload.create({
      data: {
        wallpaperId: wallpaperId.toString(),
        imageUrl: imageUrl,
        photographer: photographer,
        userId: userId,
      },
    });
    await this.invalidatDownloadCache();
    console.log(save);
    return {
      success: true,
    };
  }

  async getDownloads(userId: number, page: number, limit: number) {
    if (!page || !limit) {
      throw new BadRequestException('Page and limit are required');
    }
    if (page < 1 || limit < 1) {
      throw new BadRequestException('Page and limit cannot be less than one');
    }
    const version =
      (await this.cacheManager.get<number>('download-cache')) ?? 1;
    const key = `userId:${userId}v:${version}:page:${page}:limit:${limit}`;
    const cacheData = await this.cacheManager.get(key);
    if (cacheData) {
      return {
        sucess: true,
        source: 'Cache',
        data: cacheData,
      };
    }
    const skip = (page - 1) * limit;
    const totalResults = await this.prisma.wallpaperDownload.count({
      where: { userId: userId },
    });
    const downloads = await this.prisma.wallpaperDownload.findMany({
      skip: skip,
      take: limit,
      where: {
        userId: userId,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
    const res = {
      downloads,
      totalResults,
    };
    await this.cacheManager.set(key, res);
    return {
      success: true,
      data: res,
      totalResults: totalResults,
    };
  }

  async invalidateFavouritesCache() {
    const version =
      (await this.cacheManager.get<number>('favourite-cache')) ?? 1;
    await this.cacheManager.set('favourite-cache', version + 1);
  }

  async invalidateCommunityCache() {
    const version =
      (await this.cacheManager.get<number>('community-cache')) ?? 1;
    await this.cacheManager.set('community-cache', version + 1);
  }

  async invalidateNotificationCache() {
    const version =
      (await this.cacheManager.get<number>('notification-cache')) ?? 1;
    await this.cacheManager.set('notification-cache', version + 1);
  }

  async invalidatDownloadCache() {
    const version =
      (await this.cacheManager.get<number>('download-cache')) ?? 1;
    await this.cacheManager.set('download-cache', version + 1);
  }

  async me(userId: number) {
    const user = await this.prisma.user.findUnique({
      where: {
        id: userId,
      },
    });
    return {
      user,
    };
  }
}
