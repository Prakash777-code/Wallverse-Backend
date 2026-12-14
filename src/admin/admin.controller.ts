import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import { AdminService } from './admin.service';
import { GetReportDto } from './dtos/getReport.dto';
import { AuthGuard } from '@nestjs/passport';
import { AdminGuard } from './strategy/adminGuardStrategy';
import { SkipThrottle } from '@nestjs/throttler';

@Controller('admin')
@UseGuards(AuthGuard('jwt'), AdminGuard)
export class AdminController {
  constructor(private adminService: AdminService) {}

  @Get('reports')
  @SkipThrottle()
  async getReports(@Query() getReportDto: GetReportDto) {
    console.log('GET REPORTS HIT');
    return this.adminService.getReports(getReportDto);
  }
}
