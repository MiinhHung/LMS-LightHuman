import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { RoleCode, SubmissionStatus } from '@prisma/client';
import { CurrentUser, Roles } from '../../common/decorators/auth.decorators';
import { AssignmentsService } from './assignments.service';
import {
  CreateAssignmentDto,
  UpdateAssignmentDto,
} from './dto/assignments.dto';

/** Authoring route nested under a module: POST /modules/:moduleId/assignments */
@Controller('modules/:moduleId/assignments')
export class ModuleAssignmentsController {
  constructor(private readonly service: AssignmentsService) {}

  @Post()
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN)
  create(
    @Param('moduleId') moduleId: string,
    @Body() dto: CreateAssignmentDto,
    @CurrentUser('id') actorId: string,
  ) {
    return this.service.createAssignment(moduleId, dto, actorId);
  }
}

@Controller('assignments')
export class AssignmentsController {
  constructor(private readonly service: AssignmentsService) {}

  @Get('my')
  listMy(@CurrentUser('id') userId: string) {
    return this.service.listForLearner(userId);
  }

  @Get('submissions')
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN, RoleCode.MENTOR)
  listSubmissions(
    @CurrentUser('id') userId: string,
    @CurrentUser('roles') roles: RoleCode[],
    @Query('status') status?: SubmissionStatus,
  ) {
    return this.service.listSubmissionsForReview(userId, roles, status);
  }

  @Post(':id/submit')
  submit(
    @Param('id') id: string,
    @Body()
    dto: { notes?: string; externalLink?: string; mediaAssetId?: string },
    @CurrentUser('id') userId: string,
  ) {
    return this.service.submit(id, userId, dto);
  }

  @Post('submissions/:submissionId/review')
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN, RoleCode.MENTOR)
  review(
    @Param('submissionId') submissionId: string,
    @Body()
    dto: {
      decision: 'PASSED' | 'NEEDS_REVISION';
      score?: number;
      comment?: string;
    },
    @CurrentUser('id') reviewerId: string,
    @CurrentUser('roles') roles: RoleCode[],
  ) {
    return this.service.review(submissionId, reviewerId, roles, dto);
  }

  @Get('kpi/:courseId')
  listKpi(@Param('courseId') courseId: string) {
    return this.service.listKpiTemplates(courseId);
  }

  @Patch('kpi/templates/:id')
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN, RoleCode.MENTOR)
  updateKpiTemplate(@Param('id') id: string, @Body() dto: any) {
    return this.service.updateKpiTemplate(id, dto);
  }

  @Get('kpi/:courseId/learner/:userId')
  async getLearnerKpi(
    @Param('courseId') courseId: string,
    @Param('userId') userId: string,
    @CurrentUser('id') requesterId: string,
    @CurrentUser('roles') roles: RoleCode[],
  ) {
    await this.service.assertCanAccessLearner(requesterId, roles, userId);
    return this.service.getLearnerKpis(courseId, userId);
  }

  @Post('kpi/templates/:templateId/evaluate/:userId')
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN, RoleCode.MENTOR)
  async evaluateKpi(
    @Param('templateId') templateId: string,
    @Param('userId') userId: string,
    @Body() dto: any,
    @CurrentUser('id') evaluatorId: string,
    @CurrentUser('roles') roles: RoleCode[],
  ) {
    if (evaluatorId === userId && !roles.includes(RoleCode.ADMIN)) {
      throw new ForbiddenException('Không thể tự đánh giá KPI của chính mình');
    }
    await this.service.assertCanAccessLearner(evaluatorId, roles, userId);
    return this.service.upsertKpiEvaluation(
      templateId,
      userId,
      evaluatorId,
      dto,
    );
  }

  // Single-segment ':id' routes are declared last so the literal routes above
  // ('my', 'submissions', 'kpi/...') always win.
  @Patch(':id')
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN)
  updateAssignment(
    @Param('id') id: string,
    @Body() dto: UpdateAssignmentDto,
    @CurrentUser('id') actorId: string,
  ) {
    return this.service.updateAssignment(id, dto, actorId);
  }

  @Delete(':id')
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN)
  deleteAssignment(
    @Param('id') id: string,
    @CurrentUser('id') actorId: string,
  ) {
    return this.service.deleteAssignment(id, actorId);
  }
}
