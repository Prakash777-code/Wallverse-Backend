import {
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AdminService } from './admin.service';
import { RoleGuard } from '../web/auth/roleGuard';
import * as authRequest from '../mobile/authRequest';
import type { AuthRequest } from '../mobile/authRequest';
import { ReportsService } from '../reports/reports.service';

@Controller('admin')
@UseGuards(RoleGuard)
export class AdminController {
  constructor(
    private adminService: AdminService,
    private reportService: ReportsService,
  ) {}

  @Get('reports')
  async getReports(
    @Req() req: AuthRequest,
    @Query() page: number,
    @Query() limit: number,
  ) {
    return this.reportService.getReports(page, limit);
  }
}
