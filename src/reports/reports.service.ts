import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ReportDto } from './dtos/report.dto';
import { Prisma, ReportCategory } from '@prisma/client';
import { EmailService } from '../mobile/auth/email.service';
import { GetReportDto } from '../admin/dtos/getReport.dto';

@Injectable()
export class ReportsService {
  constructor(
    private prisma: PrismaService,
    private emailservice: EmailService,
  ) {}

  async reportPost(reportDto: ReportDto, userId: number) {
    const { postId, category, description } = reportDto;
    console.log('RECIEVED ', postId, category, description);
    const isPost = await this.prisma.uploadedWallpapers.findUnique({
      where: {
        id: Number(postId),
      },
    });
    if (!isPost) {
      throw new BadRequestException('Post do not exists');
    }
    const user = await this.prisma.user.findUnique({
      where: {
        id: userId,
      },
    });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    console.log(postId, category, description, 'By ', userId);
    try {
      const report = await this.prisma.reports.create({
        data: {
          reporterId: userId,
          postId: Number(postId),
          category: category as ReportCategory,
          description: description,
        },
      });
      /* await this.emailservice.sendReportMail(
        report.id,
        Number(postId),
        user.name,
        category,
        description,
        report.created_at.toLocaleString('en-IN', {
          dateStyle: 'medium',
          timeStyle: 'short',
          timeZone: 'Asia/Kolkata',
        }),
      ); */
      return {
        success: 'True',
        message: 'Post reported successfully',
        reportDetails: report,
      };
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('Post was already reported by you');
      }
      console.log('ERROR WHILE SENDING REPORT ', error);
    }
  }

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
}
