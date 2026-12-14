import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { GetReportDto } from './dtos/getReport.dto';

@Injectable()
export class AdminService {
  constructor(private prisma: PrismaService) {}

  async getReports(getReportDto: GetReportDto) {
    const { page, limit } = getReportDto;
    if (Number(page) < 1 || Number(limit) < 1) {
      throw new BadRequestException('Page and number cannot be less than 1');
    }
    const skip = (Number(page) - 1) * Number(page);
    const totalReports = await this.prisma.reports.count();
    const status = await this.prisma.reports.groupBy({
      _count: {
        status: true,
      },
      by: ['status'],
    });
    const res = await this.prisma.reports.findMany({
      skip: skip,
      take: Number(limit),
      select: {
        id: true,
        user: {
          select: {
            name: true,
          },
        },
        reporterId: true,
        category: true,
        description: true,
        postId: true,
        post: {
          select: {
            imageUrl: true,
          },
        },
        created_at: true,
      },
      orderBy: {
        created_at: 'desc',
      },
    });
    return {
      success: true,
      reports: res,
      status: status,
      totalReports: totalReports,
    };
  }

  async getDashBoard() {
    try {
      const [
        totalReports,
        totalPendingReport,
        totalUsers,
        totalUploadedWallpapers,
      ] = await Promise.all([
        this.prisma.reports.count(),
        this.prisma.reports.count({
          where: {
            status: 'PENDING',
          },
        }),
        this.prisma.user.count(),
        this.prisma.uploadedWallpapers.count(),
      ]);
      return {
        totalReports: totalReports,
        totalPendingReport: totalPendingReport,
        totalUsers: totalUsers,
        totalUploadedWallpapers: totalUploadedWallpapers,
      };
    } catch (e) {
      console.log(e);
      return {
        success: false,
        message: 'Internal server error',
      };
    }
  }
}
