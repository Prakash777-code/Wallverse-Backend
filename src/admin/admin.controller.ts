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
import { GetReportDto } from './dtos/getReport.dto';
import { AuthGuard } from '@nestjs/passport';
import { AdminGuard } from './strategy/adminGuardStrategy';
import { SkipThrottle } from '@nestjs/throttler';

import { RoleGuard } from '../web/auth/roleGuard';
import * as authRequest from '../mobile/authRequest';
import type { AuthRequest } from '../mobile/authRequest';
import { ReportsService } from '../reports/reports.service';

@Controller('admin')
@UseGuards(AuthGuard('jwt'), AdminGuard)
export class AdminController {
  constructor(
    private adminService: AdminService,
    private reportService: ReportsService,
  ) {}

  @Get('reports')
  @SkipThrottle()
  async getReports(@Query() getReportDto: GetReportDto) {
    return this.adminService.getReports(getReportDto);
  }
}
