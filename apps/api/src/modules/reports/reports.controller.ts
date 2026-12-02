import { Controller, Get, Query, Res } from '@nestjs/common';
import { ProgramType, RoleCode } from '@prisma/client';
import { Response } from 'express';
import { CurrentUser, Roles } from '../../common/decorators/auth.decorators';
import { ReportsService } from './reports.service';

@Controller('reports')
export class ReportsController {
  constructor(private readonly service: ReportsService) {}

  @Get('learner-dashboard')
  learnerDashboard(@CurrentUser('id') userId: string) {
    return this.service.getLearnerDashboard(userId);
  }

  @Get('admin-dashboard')
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN, RoleCode.MENTOR)
  adminDashboard(
    @Query('departmentId') departmentId?: string,
    @Query('courseId') courseId?: string,
    @Query('programType') programType?: ProgramType,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.service.getAdminDashboard({
      departmentId,
      courseId,
      programType,
      from,
      to,
    });
  }

  @Get('export')
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN)
  async export(
    @Query('type')
    type: 'progress' | 'quiz' | 'sessions' | 'onboarding' = 'progress',
    @Query('format') format: 'xlsx' | 'csv' = 'xlsx',
    @Res() res: Response,
  ) {
    const buffer = await this.service.exportReport(type, format);
    if (format === 'csv') {
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="lms-report-${type}.csv"`,
      );
    } else {
      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      );
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="lms-report-${type}.xlsx"`,
      );
    }
    res.send(buffer);
  }
}
