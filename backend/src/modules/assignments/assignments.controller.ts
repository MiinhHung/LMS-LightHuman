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
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { RoleCode, SubmissionStatus } from '@prisma/client';
import { CurrentUser, Roles } from '../../common/decorators/auth.decorators';
import { AssignmentsService } from './assignments.service';
import {
  CreateAssignmentDto,
  EvaluateKpiDto,
  ReviewSubmissionDto,
  SubmitAssignmentDto,
  UpdateAssignmentDto,
  UpdateKpiTemplateDto,
} from './dto/assignments.dto';

@ApiTags('Bài thực hành & KPI')
@ApiBearerAuth()
/** Authoring route nested under a module: POST /modules/:moduleId/assignments */
@Controller('modules/:moduleId/assignments')
export class ModuleAssignmentsController {
  constructor(private readonly service: AssignmentsService) {}

  @Post()
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN)
  @ApiOperation({ summary: 'Tạo bài thực hành mới trong module' })
  @ApiParam({ name: 'moduleId', description: 'ID module' })
  @ApiResponse({ status: 201, description: 'Bài thực hành đã tạo' })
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
  @ApiOperation({
    summary: 'Danh sách bài thực hành của học viên (theo khóa học được giao)',
  })
  @ApiResponse({ status: 200, description: 'Danh sách bài thực hành' })
  listMy(@CurrentUser('id') userId: string) {
    return this.service.listForLearner(userId);
  }

  @Get('submissions')
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN, RoleCode.MENTOR)
  @ApiOperation({
    summary: 'Danh sách bài nộp chờ chấm/đã chấm (mentor/admin)',
  })
  @ApiQuery({
    name: 'status',
    required: false,
    enum: SubmissionStatus,
    description: 'Lọc theo trạng thái',
  })
  @ApiResponse({ status: 200, description: 'Danh sách bài nộp' })
  listSubmissions(
    @CurrentUser('id') userId: string,
    @CurrentUser('roles') roles: RoleCode[],
    @Query('status') status?: SubmissionStatus,
  ) {
    return this.service.listSubmissionsForReview(userId, roles, status);
  }

  @Post(':id/submit')
  @ApiOperation({ summary: 'Nộp bài thực hành' })
  @ApiParam({ name: 'id', description: 'ID bài thực hành' })
  @ApiResponse({ status: 201, description: 'Đã nộp bài' })
  @ApiResponse({ status: 400, description: 'Đã nộp hoặc bài chưa mở' })
  @ApiResponse({ status: 404, description: 'Không tìm thấy bài thực hành' })
  submit(
    @Param('id') id: string,
    @Body() dto: SubmitAssignmentDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.service.submit(id, userId, dto);
  }

  @Post('submissions/:submissionId/review')
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN, RoleCode.MENTOR)
  @ApiOperation({ summary: 'Chấm bài thực hành (mentor/admin)' })
  @ApiParam({ name: 'submissionId', description: 'ID bài nộp' })
  @ApiResponse({ status: 200, description: 'Đã chấm xong' })
  @ApiResponse({ status: 404, description: 'Không tìm thấy bài nộp' })
  review(
    @Param('submissionId') submissionId: string,
    @Body() dto: ReviewSubmissionDto,
    @CurrentUser('id') reviewerId: string,
    @CurrentUser('roles') roles: RoleCode[],
  ) {
    return this.service.review(submissionId, reviewerId, roles, dto);
  }

  @Get('kpi/:courseId')
  @ApiOperation({ summary: 'Danh sách mẫu KPI của khóa học' })
  @ApiParam({ name: 'courseId', description: 'ID khóa học' })
  @ApiResponse({ status: 200, description: 'Danh sách KPI template' })
  listKpi(@Param('courseId') courseId: string) {
    return this.service.listKpiTemplates(courseId);
  }

  @Patch('kpi/templates/:id')
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN)
  @ApiOperation({ summary: 'Cập nhật mẫu KPI' })
  @ApiParam({ name: 'id', description: 'ID mẫu KPI' })
  @ApiResponse({ status: 200, description: 'Đã cập nhật' })
  updateKpiTemplate(
    @Param('id') id: string,
    @Body() dto: UpdateKpiTemplateDto,
    @CurrentUser('id') actorId: string,
  ) {
    return this.service.updateKpiTemplate(id, dto, actorId);
  }

  @Get('kpi/:courseId/learner/:userId')
  @ApiOperation({ summary: 'Xem KPI của một học viên trong khóa học' })
  @ApiParam({ name: 'courseId', description: 'ID khóa học' })
  @ApiParam({ name: 'userId', description: 'ID học viên' })
  @ApiResponse({ status: 200, description: 'KPI của học viên' })
  @ApiResponse({ status: 403, description: 'Không có quyền xem' })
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
  @ApiOperation({ summary: 'Đánh giá KPI cho học viên' })
  @ApiParam({ name: 'templateId', description: 'ID mẫu KPI' })
  @ApiParam({ name: 'userId', description: 'ID học viên' })
  @ApiResponse({ status: 200, description: 'Đã đánh giá' })
  @ApiResponse({
    status: 403,
    description: 'Không thể tự đánh giá hoặc không có quyền',
  })
  async evaluateKpi(
    @Param('templateId') templateId: string,
    @Param('userId') userId: string,
    @Body() dto: EvaluateKpiDto,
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
  @ApiOperation({ summary: 'Cập nhật bài thực hành' })
  @ApiParam({ name: 'id', description: 'ID bài thực hành' })
  @ApiResponse({ status: 200, description: 'Đã cập nhật' })
  @ApiResponse({ status: 404, description: 'Không tìm thấy bài thực hành' })
  updateAssignment(
    @Param('id') id: string,
    @Body() dto: UpdateAssignmentDto,
    @CurrentUser('id') actorId: string,
  ) {
    return this.service.updateAssignment(id, dto, actorId);
  }

  @Delete(':id')
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN)
  @ApiOperation({ summary: 'Xóa bài thực hành (chỉ khi chưa có bài nộp)' })
  @ApiParam({ name: 'id', description: 'ID bài thực hành' })
  @ApiResponse({ status: 200, description: 'Đã xóa' })
  @ApiResponse({ status: 404, description: 'Không tìm thấy bài thực hành' })
  @ApiResponse({ status: 409, description: 'Đã có bài nộp, không thể xóa' })
  deleteAssignment(
    @Param('id') id: string,
    @CurrentUser('id') actorId: string,
  ) {
    return this.service.deleteAssignment(id, actorId);
  }
}
