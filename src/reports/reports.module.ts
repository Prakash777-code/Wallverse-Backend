import { Module } from '@nestjs/common';
import { ReportsController } from './reports.controller';
import { ReportsService } from './reports.service';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from '../mobile/auth/email.service';

@Module({
  controllers: [ReportsController],
  providers: [ReportsService, PrismaService, EmailService],
  exports: [ReportsService, ReportsModule],
})
export class ReportsModule {}
