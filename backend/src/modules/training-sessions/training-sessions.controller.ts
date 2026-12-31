import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import {
  AttendanceStatus,
  RoleCode,
  SessionFormat,
  TrainingSessionStatus,
} from '@prisma/client';
import type { Response } from 'express';
import { CurrentUser, Roles } from '../../common/decorators/auth.decorators';
import { TrainingSessionsService } from './training-sessions.service';
import {
  CancelRegistrationDto,
  CreateTrainingSessionDto,
  UpdateTrainingSessionDto,
  RegisterAttendanceDto,
} from './dto/training-sessions.dto';

@ApiTags('Lớp Training & Điểm danh')
@ApiBearerAuth()
@Controller('training-sessions')
export class TrainingSessionsController {
  constructor(private readonly service: TrainingSessionsService) {}

  @Get()
  @ApiOperation({ summary: 'Danh sách lớp Training' })
  @ApiQuery({
    name: 'from',
    required: false,
    description: 'Từ ngày (YYYY-MM-DD)',
  })
  @ApiQuery({
    name: 'to',
    required: false,
    description: 'Đến ngày (YYYY-MM-DD)',
  })
  @ApiQuery({ name: 'topic', required: false, description: 'Lọc theo chủ đề' })
  @ApiQuery({
    name: 'format',
    required: false,
    enum: SessionFormat,
    description: 'Hình thức',
  })
  @ApiQuery({
    name: 'trainerId',
    required: false,
    description: 'ID giảng viên',
  })
  @ApiQuery({
    name: 'status',
    required: false,
    enum: TrainingSessionStatus,
    description: 'Trạng thái',
  })
  @ApiQuery({
    name: 'includeDraft',
    required: false,
    type: Boolean,
    description: 'Bao gồm bản nháp (ADMIN/HR_ADMIN)',
  })
  @ApiResponse({ status: 200, description: 'Danh sách lớp Training' })
  list(
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('topic') topic?: string,
    @Query('format') format?: SessionFormat,
    @Query('trainerId') trainerId?: string,
    @Query('status') status?: TrainingSessionStatus,
    @Query('includeDraft') includeDraft?: string,
    @CurrentUser('roles') roles: RoleCode[] = [],
  ) {
    const canSeeDraft =
      includeDraft === 'true' &&
      (roles.includes(RoleCode.ADMIN) || roles.includes(RoleCode.HR_ADMIN));
    return this.service.list({
      from,
      to,
      topic,
      format,
      trainerId,
      status,
      includeDraft: canSeeDraft,
    });
  }

  @Get('my')
  @ApiOperation({ summary: 'Lớp Training đã đăng ký của học viên' })
  @ApiResponse({ status: 200, description: 'Danh sách đăng ký' })
  getMy(@CurrentUser('id') userId: string) {
    return this.service.getMyRegistrations(userId);
  }

  // The detail lists every registrant with email and attendance notes: staff only
  @Get(':id')
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN, RoleCode.MENTOR)
  @ApiOperation({ summary: 'Chi tiết lớp Training (kèm danh sách đăng ký)' })
  @ApiParam({ name: 'id', description: 'ID lớp Training' })
  @ApiResponse({ status: 200, description: 'Chi tiết lớp' })
  @ApiResponse({ status: 404, description: 'Không tìm thấy lớp' })
  getOne(@Param('id') id: string) {
    return this.service.getDetail(id);
  }

  @Post()
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN)
  @ApiOperation({ summary: 'Tạo lớp Training mới' })
  @ApiResponse({ status: 201, description: 'Lớp đã tạo' })
  create(
    @Body() dto: CreateTrainingSessionDto,
    @CurrentUser('id') actorId: string,
  ) {
    return this.service.create(dto, actorId);
  }

  @Patch(':id')
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN)
  @ApiOperation({ summary: 'Cập nhật lớp Training' })
  @ApiParam({ name: 'id', description: 'ID lớp Training' })
  @ApiResponse({ status: 200, description: 'Lớp đã cập nhật' })
  @ApiResponse({ status: 404, description: 'Không tìm thấy lớp' })
  update(
    @Param('id') id: string,
    @Body() dto: UpdateTrainingSessionDto,
    @CurrentUser('id') actorId: string,
  ) {
    return this.service.update(id, dto, actorId);
  }

  @Post(':id/clone')
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN)
  @ApiOperation({ summary: 'Nhân bản lớp Training' })
  @ApiParam({ name: 'id', description: 'ID lớp Training' })
  @ApiResponse({ status: 201, description: 'Lớp mới đã tạo' })
  clone(@Param('id') id: string, @CurrentUser('id') actorId: string) {
    return this.service.cloneSession(id, actorId);
  }

  @Post(':id/register')
  @ApiOperation({ summary: 'Đăng ký tham gia lớp Training' })
  @ApiParam({ name: 'id', description: 'ID lớp Training' })
  @ApiResponse({ status: 201, description: 'Đã đăng ký (có thể vào waitlist)' })
  @ApiResponse({ status: 400, description: 'Đã đăng ký hoặc lớp đã kết thúc' })
  @ApiResponse({ status: 404, description: 'Không tìm thấy lớp' })
  register(@Param('id') id: string, @CurrentUser('id') userId: string) {
    return this.service.register(id, userId);
  }

  @Post(':id/cancel')
  @ApiOperation({ summary: 'Hủy đăng ký lớp Training' })
  @ApiParam({ name: 'id', description: 'ID lớp Training' })
  @ApiResponse({ status: 200, description: 'Đã hủy đăng ký' })
  @ApiResponse({
    status: 400,
    description: 'Không thể hủy (đã quá hạn hoặc đã điểm danh)',
  })
  @ApiResponse({ status: 404, description: 'Không tìm thấy đăng ký' })
  cancel(
    @Param('id') id: string,
    @Body() dto: CancelRegistrationDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.service.cancelRegistration(id, userId, dto.reason);
  }

  @Patch('registrations/:regId')
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN)
  @ApiOperation({ summary: 'Duyệt/từ chối đăng ký (khi requireApproval=true)' })
  @ApiParam({ name: 'regId', description: 'ID đăng ký' })
  @ApiResponse({ status: 200, description: 'Đã cập nhật trạng thái đăng ký' })
  @ApiResponse({ status: 404, description: 'Không tìm thấy đăng ký' })
  reviewRegistration(
    @Param('regId') regId: string,
    @Body() dto: { decision: 'CONFIRMED' | 'REJECTED' },
    @CurrentUser('id') actorId: string,
  ) {
    return this.service.reviewRegistration(regId, dto.decision, actorId);
  }

  @Post(':id/attendance')
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN, RoleCode.MENTOR)
  @ApiOperation({ summary: 'Ghi điểm danh cho lớp Training' })
  @ApiParam({ name: 'id', description: 'ID lớp Training' })
  @ApiResponse({ status: 200, description: 'Đã ghi điểm danh' })
  @ApiResponse({ status: 404, description: 'Không tìm thấy lớp' })
  recordAttendance(
    @Param('id') id: string,
    @Body() dto: RegisterAttendanceDto,
    @CurrentUser('id') recorderId: string,
  ) {
    return this.service.recordAttendance(id, dto.records, recorderId);
  }

  @Get(':id/export')
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN, RoleCode.MENTOR)
  @ApiOperation({ summary: 'Xuất danh sách đăng ký ra Excel' })
  @ApiParam({ name: 'id', description: 'ID lớp Training' })
  @ApiResponse({
    status: 200,
    description: 'File Excel',
    content: {
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': {},
    },
  })
  @ApiResponse({ status: 404, description: 'Không tìm thấy lớp' })
  async exportRegistrations(@Param('id') id: string, @Res() res: Response) {
    const buffer = await this.service.exportRegistrationsBuffer(id);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="training-session-${id}.xlsx"`,
    );
    res.send(buffer);
  }
}
