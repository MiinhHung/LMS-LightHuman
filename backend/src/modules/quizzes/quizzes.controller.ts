import {
  Body,
  Controller,
  Delete,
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
import { RoleCode, ShowAnswerPolicy } from '@prisma/client';
import { CurrentUser, Roles } from '../../common/decorators/auth.decorators';
import {
  CreateQuestionDto,
  CreateQuizDto,
  GradeEssayDto,
  GrantExtraAttemptsDto,
  SubmitAttemptDto,
  UpdateQuestionDto,
  UpdateQuizDto,
} from './dto/quizzes.dto';
import { QuizzesService } from './quizzes.service';

@ApiTags('Quiz & Bài kiểm tra')
@ApiBearerAuth()
@Controller('quizzes')
export class QuizzesController {
  constructor(private readonly quizzesService: QuizzesService) {}

  @Get()
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN, RoleCode.MENTOR)
  @ApiOperation({ summary: 'Danh sách quiz (cho quản trị)' })
  @ApiQuery({
    name: 'moduleId',
    required: false,
    description: 'Lọc theo module',
  })
  @ApiQuery({
    name: 'bankOnly',
    required: false,
    type: Boolean,
    description: 'Chỉ lấy ngân hàng câu hỏi',
  })
  @ApiResponse({ status: 200, description: 'Danh sách quiz' })
  list(
    @Query('moduleId') moduleId?: string,
    @Query('bankOnly') bankOnly?: string,
  ) {
    return this.quizzesService.listQuizzes(moduleId, bankOnly === 'true');
  }

  @Get('my')
  @ApiOperation({ summary: 'Quiz của học viên (đã giao/đã xuất bản)' })
  @ApiResponse({ status: 200, description: 'Danh sách quiz của học viên' })
  getMyQuizzes(@CurrentUser('id') userId: string) {
    return this.quizzesService.getMyQuizzes(userId);
  }

  @Get('pending-review')
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN, RoleCode.MENTOR)
  @ApiOperation({ summary: 'Danh sách bài tự luận chờ chấm' })
  @ApiResponse({ status: 200, description: 'Danh sách lượt làm bài chờ chấm' })
  listPendingReview() {
    return this.quizzesService.listPendingReview();
  }

  /** Essay attempts already graded by a mentor/admin (most recent first). */
  @Get('reviewed')
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN, RoleCode.MENTOR)
  @ApiOperation({ summary: 'Danh sách bài tự luận đã chấm' })
  @ApiResponse({ status: 200, description: 'Danh sách lượt làm bài đã chấm' })
  listReviewed() {
    return this.quizzesService.listReviewed();
  }

  @Get(':id')
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN, RoleCode.MENTOR)
  @ApiOperation({ summary: 'Chi tiết quiz (kèm câu hỏi, đáp án, lượt làm)' })
  @ApiParam({ name: 'id', description: 'ID quiz' })
  @ApiResponse({ status: 200, description: 'Chi tiết quiz' })
  @ApiResponse({ status: 404, description: 'Không tìm thấy quiz' })
  getOne(@Param('id') id: string) {
    return this.quizzesService.getQuizForAdmin(id);
  }

  @Post()
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN)
  @ApiOperation({ summary: 'Tạo quiz mới' })
  @ApiResponse({ status: 201, description: 'Quiz đã tạo' })
  create(@Body() dto: CreateQuizDto, @CurrentUser('id') actorId: string) {
    return this.quizzesService.createQuiz(dto, actorId);
  }

  @Patch(':id')
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN)
  @ApiOperation({ summary: 'Cập nhật quiz' })
  @ApiParam({ name: 'id', description: 'ID quiz' })
  @ApiResponse({ status: 200, description: 'Quiz đã cập nhật' })
  @ApiResponse({ status: 404, description: 'Không tìm thấy quiz' })
  update(
    @Param('id') id: string,
    @Body() dto: UpdateQuizDto,
    @CurrentUser('id') actorId: string,
  ) {
    return this.quizzesService.updateQuiz(id, dto, actorId);
  }

  @Post(':id/questions')
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN)
  @ApiOperation({ summary: 'Thêm câu hỏi vào quiz' })
  @ApiParam({ name: 'id', description: 'ID quiz' })
  @ApiResponse({ status: 201, description: 'Câu hỏi đã tạo' })
  addQuestion(
    @Param('id') id: string,
    @Body() dto: CreateQuestionDto,
    @CurrentUser('id') actorId: string,
  ) {
    return this.quizzesService.addQuestion(id, dto, actorId);
  }

  @Delete('questions/:questionId')
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN)
  @ApiOperation({ summary: 'Xóa câu hỏi' })
  @ApiParam({ name: 'questionId', description: 'ID câu hỏi' })
  @ApiResponse({ status: 200, description: 'Đã xóa' })
  @ApiResponse({ status: 404, description: 'Không tìm thấy câu hỏi' })
  @ApiResponse({
    status: 409,
    description: 'Không xóa được (đã có câu trả lời)',
  })
  deleteQuestion(
    @Param('questionId') questionId: string,
    @CurrentUser('id') actorId: string,
  ) {
    return this.quizzesService.deleteQuestion(questionId, actorId);
  }

  @Patch('questions/:questionId')
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN)
  @ApiOperation({ summary: 'Cập nhật câu hỏi' })
  @ApiParam({ name: 'questionId', description: 'ID câu hỏi' })
  @ApiResponse({ status: 200, description: 'Câu hỏi đã cập nhật' })
  @ApiResponse({ status: 404, description: 'Không tìm thấy câu hỏi' })
  updateQuestion(
    @Param('questionId') questionId: string,
    @Body() dto: UpdateQuestionDto,
    @CurrentUser('id') actorId: string,
  ) {
    return this.quizzesService.updateQuestion(questionId, dto, actorId);
  }

  @Post(':id/start')
  @ApiOperation({ summary: 'Bắt đầu làm bài quiz (tạo lượt làm mới)' })
  @ApiParam({ name: 'id', description: 'ID quiz' })
  @ApiResponse({ status: 201, description: 'Lượt làm bài đã tạo' })
  @ApiResponse({
    status: 400,
    description: 'Hết lượt làm hoặc chưa hoàn thành bài học trước',
  })
  @ApiResponse({ status: 404, description: 'Không tìm thấy quiz' })
  startAttempt(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
    @CurrentUser('roles') roles: RoleCode[],
  ) {
    return this.quizzesService.startAttempt(id, userId, roles);
  }

  @Get('attempts/:attemptId')
  @ApiOperation({ summary: 'Xem chi tiết lượt làm bài (học viên)' })
  @ApiParam({ name: 'attemptId', description: 'ID lượt làm bài' })
  @ApiResponse({
    status: 200,
    description: 'Chi tiết lượt làm bài (đã lọc đáp án theo chính sách)',
  })
  @ApiResponse({
    status: 403,
    description: 'Không phải chủ sở hữu lượt làm bài',
  })
  @ApiResponse({ status: 404, description: 'Không tìm thấy lượt làm bài' })
  getAttempt(
    @Param('attemptId') attemptId: string,
    @CurrentUser('id') userId: string,
    @CurrentUser('roles') roles: RoleCode[],
  ) {
    return this.quizzesService.formatAttemptForLearner(
      attemptId,
      userId,
      roles,
    );
  }

  @Post('attempts/:attemptId/submit')
  @ApiOperation({ summary: 'Nộp bài quiz' })
  @ApiParam({ name: 'attemptId', description: 'ID lượt làm bài' })
  @ApiResponse({ status: 200, description: 'Kết quả chấm điểm' })
  @ApiResponse({ status: 400, description: 'Lượt làm bài đã nộp hoặc hết giờ' })
  @ApiResponse({ status: 404, description: 'Không tìm thấy lượt làm bài' })
  submitAttempt(
    @Param('attemptId') attemptId: string,
    @Body() dto: SubmitAttemptDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.quizzesService.submitAttempt(attemptId, userId, dto.answers);
  }

  @Post('attempts/:attemptId/grade-essay')
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN, RoleCode.MENTOR)
  @ApiOperation({ summary: 'Chấm bài tự luận (mentor/admin)' })
  @ApiParam({ name: 'attemptId', description: 'ID lượt làm bài' })
  @ApiResponse({ status: 200, description: 'Đã chấm xong' })
  @ApiResponse({ status: 404, description: 'Không tìm thấy lượt làm bài' })
  gradeEssay(
    @Param('attemptId') attemptId: string,
    @Body() dto: GradeEssayDto,
    @CurrentUser('id') graderId: string,
  ) {
    return this.quizzesService.gradeEssayAttempt(
      attemptId,
      graderId,
      dto.grades,
    );
  }

  @Post(':id/grant-attempts/:userId')
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN, RoleCode.MENTOR)
  @ApiOperation({ summary: 'Cấp lượt làm thêm cho học viên' })
  @ApiParam({ name: 'id', description: 'ID quiz' })
  @ApiParam({ name: 'userId', description: 'ID học viên' })
  @ApiResponse({ status: 200, description: 'Đã cấp lượt làm thêm' })
  @ApiResponse({
    status: 404,
    description: 'Không tìm thấy quiz hoặc học viên',
  })
  grantExtra(
    @Param('id') quizId: string,
    @Param('userId') userId: string,
    @Body() dto: GrantExtraAttemptsDto,
    @CurrentUser('id') actorId: string,
  ) {
    return this.quizzesService.grantExtraAttempts(
      quizId,
      userId,
      dto.extra ?? 1,
      actorId,
    );
  }
}
