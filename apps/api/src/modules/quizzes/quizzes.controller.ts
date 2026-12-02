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
import { RoleCode } from '@prisma/client';
import { CurrentUser, Roles } from '../../common/decorators/auth.decorators';
import {
  CreateQuestionDto,
  SubmitAttemptDto,
  UpdateQuestionDto,
  UpdateQuizDto,
} from './dto/quizzes.dto';
import { QuizzesService } from './quizzes.service';

@Controller('quizzes')
export class QuizzesController {
  constructor(private readonly quizzesService: QuizzesService) {}

  @Get()
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN, RoleCode.MENTOR)
  list(
    @Query('moduleId') moduleId?: string,
    @Query('bankOnly') bankOnly?: string,
  ) {
    return this.quizzesService.listQuizzes(moduleId, bankOnly === 'true');
  }

  @Get('my')
  getMyQuizzes(@CurrentUser('id') userId: string) {
    return this.quizzesService.getMyQuizzes(userId);
  }

  @Get('pending-review')
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN, RoleCode.MENTOR)
  listPendingReview() {
    return this.quizzesService.listPendingReview();
  }

  /** Essay attempts already graded by a mentor/admin (most recent first). */
  @Get('reviewed')
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN, RoleCode.MENTOR)
  listReviewed() {
    return this.quizzesService.listReviewed();
  }

  @Get(':id')
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN, RoleCode.MENTOR)
  getOne(@Param('id') id: string) {
    return this.quizzesService.getQuizForAdmin(id);
  }

  @Post()
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN)
  create(@Body() dto: any, @CurrentUser('id') actorId: string) {
    return this.quizzesService.createQuiz(dto, actorId);
  }

  @Patch(':id')
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN)
  update(
    @Param('id') id: string,
    @Body() dto: UpdateQuizDto,
    @CurrentUser('id') actorId: string,
  ) {
    return this.quizzesService.updateQuiz(id, dto, actorId);
  }

  @Post(':id/questions')
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN)
  addQuestion(
    @Param('id') id: string,
    @Body() dto: CreateQuestionDto,
    @CurrentUser('id') actorId: string,
  ) {
    return this.quizzesService.addQuestion(id, dto, actorId);
  }

  @Delete('questions/:questionId')
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN)
  deleteQuestion(
    @Param('questionId') questionId: string,
    @CurrentUser('id') actorId: string,
  ) {
    return this.quizzesService.deleteQuestion(questionId, actorId);
  }

  @Patch('questions/:questionId')
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN)
  updateQuestion(
    @Param('questionId') questionId: string,
    @Body() dto: UpdateQuestionDto,
    @CurrentUser('id') actorId: string,
  ) {
    return this.quizzesService.updateQuestion(questionId, dto, actorId);
  }

  @Post(':id/start')
  startAttempt(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
    @CurrentUser('roles') roles: RoleCode[],
  ) {
    return this.quizzesService.startAttempt(id, userId, roles);
  }

  @Get('attempts/:attemptId')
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
  submitAttempt(
    @Param('attemptId') attemptId: string,
    @Body() dto: SubmitAttemptDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.quizzesService.submitAttempt(attemptId, userId, dto.answers);
  }

  @Post('attempts/:attemptId/grade-essay')
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN, RoleCode.MENTOR)
  gradeEssay(
    @Param('attemptId') attemptId: string,
    @Body()
    dto: {
      grades: Array<{
        questionId: string;
        pointsAwarded: number;
        graderComment?: string;
      }>;
    },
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
  grantExtra(
    @Param('id') quizId: string,
    @Param('userId') userId: string,
    @Body() dto: { extra: number },
    @CurrentUser('id') actorId: string,
  ) {
    return this.quizzesService.grantExtraAttempts(
      quizId,
      userId,
      dto.extra || 1,
      actorId,
    );
  }
}
