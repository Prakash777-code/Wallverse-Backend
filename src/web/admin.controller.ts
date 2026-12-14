import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ReportsService } from '../reports/reports.service';
import { GetReportDto } from '../admin/dtos/getReport.dto';
import { AuthGuard } from './auth/auth.guard';
import { AdminGuard } from '../admin/strategy/adminGuardStrategy';
import { AdminService } from '../admin/admin.service';

@Controller('web')
@UseGuards(AuthGuard, AdminGuard)
export class AdminController {
  constructor(
    private reportService: ReportsService,
    private adminService: AdminService,
  ) {}

  @Get('reports')
  async getReportedWallpapers(@Query() query: GetReportDto) {
    return this.reportService.getReports(query);
  }

  @Get('dashboard')
  async getdashBoard() {
    console.log('DASHBOARD HIT');
    return this.adminService.getDashBoard();
  }
}
