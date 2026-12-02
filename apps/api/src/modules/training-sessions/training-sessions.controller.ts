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
  AttendanceStatus,
  RoleCode,
  SessionFormat,
  TrainingSessionStatus,
} from '@prisma/client';
import { Response } from 'express';
import { CurrentUser, Roles } from '../../common/decorators/auth.decorators';
import { TrainingSessionsService } from './training-sessions.service';

@Controller('training-sessions')
export class TrainingSessionsController {
  constructor(private readonly service: TrainingSessionsService) {}

  @Get()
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
  getMy(@CurrentUser('id') userId: string) {
    return this.service.getMyRegistrations(userId);
  }

  @Get(':id')
  getOne(@Param('id') id: string) {
    return this.service.getDetail(id);
  }

  @Post()
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN)
  create(@Body() dto: any, @CurrentUser('id') actorId: string) {
    return this.service.create(dto, actorId);
  }

  @Patch(':id')
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN)
  update(
    @Param('id') id: string,
    @Body() dto: any,
    @CurrentUser('id') actorId: string,
  ) {
    return this.service.update(id, dto, actorId);
  }

  @Post(':id/clone')
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN)
  clone(@Param('id') id: string, @CurrentUser('id') actorId: string) {
    return this.service.cloneSession(id, actorId);
  }

  @Post(':id/register')
  register(@Param('id') id: string, @CurrentUser('id') userId: string) {
    return this.service.register(id, userId);
  }

  @Post(':id/cancel')
  cancel(
    @Param('id') id: string,
    @Body() dto: { reason?: string },
    @CurrentUser('id') userId: string,
  ) {
    return this.service.cancelRegistration(id, userId, dto?.reason);
  }

  @Patch('registrations/:regId')
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN)
  reviewRegistration(
    @Param('regId') regId: string,
    @Body() dto: { decision: 'CONFIRMED' | 'REJECTED' },
    @CurrentUser('id') actorId: string,
  ) {
    return this.service.reviewRegistration(regId, dto.decision, actorId);
  }

  @Post(':id/attendance')
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN, RoleCode.MENTOR)
  recordAttendance(
    @Param('id') id: string,
    @Body()
    dto: {
      records: Array<{
        userId: string;
        status: AttendanceStatus;
        note?: string;
      }>;
    },
    @CurrentUser('id') recorderId: string,
  ) {
    return this.service.recordAttendance(id, dto.records, recorderId);
  }

  @Get(':id/export')
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN, RoleCode.MENTOR)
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
