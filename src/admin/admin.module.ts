import { Module } from '@nestjs/common';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import { JwtModule } from '@nestjs/jwt';
import { ReportsService } from '../reports/reports.service';

@Module({
  controllers: [AdminController],
  providers: [AdminService],
  imports: [
    JwtModule.register({
      secret: process.env.JWT_SECRET,
    }),
    ReportsService,
  ],
})
export class AdminModule {}
