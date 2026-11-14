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

@Injectable()
export class ReportsService {
  constructor(
    private prisma: PrismaService,
    private emailservice: EmailService,
  ) {}

  async reportPost(reportDto: ReportDto, userId: number) {
    const { postId, category, description } = reportDto;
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
      try {
        await this.emailservice.sendReportMail(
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
        );
      } catch (e) {
        console.log('ERROR WHILE SENDING REPORT MAIL');
      }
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
      throw error;
    }
  }

  async getReports(page: number, limit: number) {
    if (!page || !limit) {
      throw new BadRequestException('Page and limit are required');
    }
    if (page < 1 || limit < 1) {
      throw new BadRequestException('Page and limit cannot be less than one ');
    }
    const skip = (page - 1) * limit;
    const totalResults = await this.prisma.reports.count();
    const reports = await this.prisma.reports.findMany({
      skip: skip,
      take: limit,
      select: {
        id: true,
        reporterId: true,
        post: {
          select: {
            imageUrl: true,
          },
        },
        user: {
          select: {
            id: true,
            name: true,
          },
        },
        category: true,
        description: true,
        created_at: true,
      },
    });
    return {
      success: true,
      reports: reports,
      totalResults: totalResults,
    };
  }
}
