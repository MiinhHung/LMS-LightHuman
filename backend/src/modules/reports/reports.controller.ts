import {
  ApiBearerAuth,
  ApiOperation,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Controller, Get, Query, Res } from '@nestjs/common';
import { ProgramType, RoleCode } from '@prisma/client';
import type { Response } from 'express';
import { CurrentUser, Roles } from '../../common/decorators/auth.decorators';
import { ReportsService } from './reports.service';

@ApiTags('Báo cáo & Xuất dữ liệu')
@ApiBearerAuth()
@Controller('reports')
export class ReportsController {
  constructor(private readonly service: ReportsService) {}

  @Get('learner-dashboard')
  @ApiOperation({
    summary:
      'Dashboard học viên (khóa học được giao, tiến độ, deadline sắp tới)',
  })
  @ApiResponse({ status: 200, description: 'Dữ liệu dashboard học viên' })
  learnerDashboard(@CurrentUser('id') userId: string) {
    return this.service.getLearnerDashboard(userId);
  }

  @Get('admin-dashboard')
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN, RoleCode.MENTOR)
  @ApiOperation({
    summary:
      'Dashboard admin/mentor (thống kê tổng quan, lọc theo phòng ban/khóa)',
  })
  @ApiQuery({
    name: 'departmentId',
    required: false,
    description: 'Lọc theo phòng ban',
  })
  @ApiQuery({
    name: 'courseId',
    required: false,
    description: 'Lọc theo khóa học',
  })
  @ApiQuery({
    name: 'programType',
    required: false,
    enum: ProgramType,
    description: 'Lọc theo loại chương trình',
  })
  @ApiQuery({
    name: 'from',
    required: false,
    example: '2026-01-01',
    description: 'Từ ngày (YYYY-MM-DD)',
  })
  @ApiQuery({
    name: 'to',
    required: false,
    example: '2026-12-31',
    description: 'Đến ngày (YYYY-MM-DD)',
  })
  @ApiResponse({ status: 200, description: 'Dữ liệu dashboard admin' })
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
  @ApiOperation({
    summary: 'Xuất báo cáo Excel/CSV (progress, quiz, sessions, onboarding)',
  })
  @ApiQuery({
    name: 'type',
    required: false,
    enum: ['progress', 'quiz', 'sessions', 'onboarding'],
    example: 'progress',
    description: 'Loại báo cáo',
  })
  @ApiQuery({
    name: 'format',
    required: false,
    enum: ['xlsx', 'csv'],
    example: 'xlsx',
    description: 'Định dạng file',
  })
  @ApiResponse({ status: 200, description: 'File Excel/CSV' })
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
