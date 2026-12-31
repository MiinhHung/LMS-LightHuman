import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  NotificationType,
  ProgressStatus,
  QuestionType,
  QuizAttemptStatus,
  RoleCode,
  ShowAnswerPolicy,
} from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../../prisma/prisma.service';
import { ProgressService } from '../progress/progress.service';
import { SettingsService } from '../settings/settings.service';
import { UpdateQuestionDto, UpdateQuizDto } from './dto/quizzes.dto';
import {
  attemptQuestions,
  canRevealAnswers,
  extraAttemptsTotal,
  hideAnswerResults,
  isAttemptExpired,
  planOptionChanges,
  quizAccessProblem,
  scoreObjectiveQuestion,
  validateQuestionOptions,
} from './quizzes.rules';

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

@Injectable()
export class QuizzesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly progressService: ProgressService,
    private readonly settingsService: SettingsService,
    private readonly notificationsService: NotificationsService,
    private readonly auditService: AuditService,
  ) {}

  async listQuizzes(moduleId?: string, bankOnly?: boolean) {
    if (bankOnly) {
      return this.prisma.question.findMany({
        where: { isBankItem: true },
        include: { options: { orderBy: { orderIndex: 'asc' } } },
        orderBy: { createdAt: 'desc' },
      });
    }
    return this.prisma.quiz.findMany({
      where: moduleId ? { moduleId } : {},
      include: {
        module: {
          include: { course: { select: { id: true, title: true } } },
        },
        program: { select: { id: true, title: true } },
        _count: { select: { questions: true, attempts: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /** A quiz added to or taken out of a module changes what its course requires. */
  private async recalculateForModule(moduleId: string | null) {
    if (!moduleId) return;
    const mod = await this.prisma.module.findUnique({
      where: { id: moduleId },
      select: { courseId: true },
    });
    if (mod) this.progressService.recalculateCourseLater(mod.courseId);
  }

  async getQuizForAdmin(quizId: string) {
    const quiz = await this.prisma.quiz.findUnique({
      where: { id: quizId },
      include: {
        module: { include: { course: true } },
        questions: {
          orderBy: { orderIndex: 'asc' },
          include: { options: { orderBy: { orderIndex: 'asc' } } },
        },
        attempts: {
          include: {
            user: { select: { id: true, fullName: true, email: true } },
          },
          orderBy: [{ submittedAt: 'desc' }, { attemptNumber: 'desc' }],
        },
      },
    });
    if (!quiz) throw new NotFoundException('Không tìm thấy bài kiểm tra');
    return quiz;
  }

  async createQuiz(
    dto: {
      moduleId?: string;
      programId?: string;
      title: string;
      description?: string;
      passingScore?: number;
      timeLimitMinutes?: number | null;
      maxAttempts?: number;
      shuffleQuestions?: boolean;
      shuffleOptions?: boolean;
      showAnswerPolicy?: ShowAnswerPolicy;
      isMandatory?: boolean;
      isPublished?: boolean;
    },
    actorId: string,
  ) {
    if (!dto.moduleId && !dto.programId) {
      throw new BadRequestException(
        'Bài kiểm tra phải gắn với một Module hoặc Chương trình hội nhập',
      );
    }
    if (
      dto.moduleId &&
      !(await this.prisma.module.findUnique({ where: { id: dto.moduleId } }))
    ) {
      throw new NotFoundException('Không tìm thấy module');
    }
    if (
      dto.programId &&
      !(await this.prisma.learningProgram.findUnique({
        where: { id: dto.programId },
      }))
    ) {
      throw new NotFoundException('Không tìm thấy chương trình');
    }

    const defaultPassing = await this.settingsService.getNumber(
      'QUIZ_DEFAULT_PASSING_SCORE',
      80,
    );
    const defaultMaxAttempts = await this.settingsService.getNumber(
      'QUIZ_DEFAULT_MAX_ATTEMPTS',
      3,
    );

    const quiz = await this.prisma.quiz.create({
      data: {
        moduleId: dto.moduleId || null,
        programId: dto.programId || null,
        title: dto.title.trim(),
        description: dto.description ?? null,
        passingScore: dto.passingScore ?? defaultPassing,
        timeLimitMinutes: dto.timeLimitMinutes ?? null,
        maxAttempts: dto.maxAttempts ?? defaultMaxAttempts,
        shuffleQuestions: dto.shuffleQuestions ?? false,
        shuffleOptions: dto.shuffleOptions ?? false,
        showAnswerPolicy: dto.showAnswerPolicy ?? ShowAnswerPolicy.AFTER_SUBMIT,
        isMandatory: dto.isMandatory ?? true,
        isPublished: dto.isPublished ?? true,
      },
    });

    await this.recalculateForModule(quiz.moduleId);

    await this.auditService.log({
      actorId,
      action: 'QUIZ_CREATED',
      entityType: 'Quiz',
      entityId: quiz.id,
    });
    return quiz;
  }

  async updateQuiz(quizId: string, dto: UpdateQuizDto, actorId: string) {
    const existing = await this.prisma.quiz.findUnique({
      where: { id: quizId },
    });
    if (!existing) throw new NotFoundException('Không tìm thấy bài kiểm tra');

    const updated = await this.prisma.quiz.update({
      where: { id: quizId },
      data: {
        ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description }
          : {}),
        ...(dto.passingScore !== undefined
          ? { passingScore: Number(dto.passingScore) }
          : {}),
        ...(dto.timeLimitMinutes !== undefined
          ? {
              timeLimitMinutes:
                dto.timeLimitMinutes === null
                  ? null
                  : Number(dto.timeLimitMinutes),
            }
          : {}),
        ...(dto.maxAttempts !== undefined
          ? { maxAttempts: Number(dto.maxAttempts) }
          : {}),
        ...(dto.shuffleQuestions !== undefined
          ? { shuffleQuestions: Boolean(dto.shuffleQuestions) }
          : {}),
        ...(dto.shuffleOptions !== undefined
          ? { shuffleOptions: Boolean(dto.shuffleOptions) }
          : {}),
        ...(dto.showAnswerPolicy !== undefined
          ? { showAnswerPolicy: dto.showAnswerPolicy }
          : {}),
        ...(dto.isMandatory !== undefined
          ? { isMandatory: Boolean(dto.isMandatory) }
          : {}),
        ...(dto.isPublished !== undefined
          ? { isPublished: Boolean(dto.isPublished) }
          : {}),
      },
    });

    if (dto.isMandatory !== undefined || dto.isPublished !== undefined) {
      await this.recalculateForModule(existing.moduleId);
    }

    await this.auditService.log({
      actorId,
      action: 'QUIZ_UPDATED',
      entityType: 'Quiz',
      entityId: quizId,
    });
    return updated;
  }

  async addQuestion(
    quizId: string,
    dto: {
      type: QuestionType;
      content: string;
      explanation?: string;
      points?: number;
      category?: string;
      isBankItem?: boolean;
      options?: Array<{ content: string; isCorrect: boolean }>;
    },
    actorId: string,
  ) {
    const quiz = await this.prisma.quiz.findUnique({ where: { id: quizId } });
    if (!quiz) throw new NotFoundException('Không tìm thấy bài kiểm tra');

    const optionError = validateQuestionOptions(dto.type, dto.options ?? []);
    if (optionError) throw new BadRequestException(optionError);

    // After the last one, even when earlier questions have been deleted
    const last = await this.prisma.question.aggregate({
      where: { quizId },
      _max: { orderIndex: true },
    });
    const question = await this.prisma.question.create({
      data: {
        quizId,
        type: dto.type,
        content: dto.content.trim(),
        explanation: dto.explanation ?? null,
        points: dto.points ?? 1,
        category: dto.category ?? null,
        isBankItem: dto.isBankItem ?? false,
        orderIndex: (last._max.orderIndex ?? 0) + 1,
        options:
          dto.type !== QuestionType.ESSAY && dto.options
            ? {
                create: dto.options.map((opt, idx) => ({
                  content: opt.content.trim(),
                  isCorrect: Boolean(opt.isCorrect),
                  orderIndex: idx + 1,
                })),
              }
            : undefined,
      },
      include: { options: { orderBy: { orderIndex: 'asc' } } },
    });

    await this.auditService.log({
      actorId,
      action: 'QUESTION_CREATED',
      entityType: 'Question',
      entityId: question.id,
      metadata: { quizId },
    });
    return question;
  }

  async updateQuestion(
    questionId: string,
    dto: UpdateQuestionDto,
    actorId: string,
  ) {
    const question = await this.prisma.question.findUnique({
      where: { id: questionId },
      include: {
        options: { orderBy: { orderIndex: 'asc' } },
        _count: { select: { answers: true } },
      },
    });
    if (!question) throw new NotFoundException('Không tìm thấy câu hỏi');

    const nextType = dto.type ?? question.type;
    const touchOptions =
      dto.options !== undefined || nextType !== question.type;
    const nextOptions =
      nextType === QuestionType.ESSAY
        ? []
        : (dto.options ??
          question.options.map((o) => ({
            id: o.id,
            content: o.content,
            isCorrect: o.isCorrect,
          })));

    const plan = planOptionChanges(
      question.options.map((o) => o.id),
      nextOptions,
    );
    if (touchOptions) {
      const optionError = validateQuestionOptions(nextType, nextOptions);
      if (optionError) throw new BadRequestException(optionError);
      if (plan.unknownIds.length > 0) {
        throw new BadRequestException(
          'Có phương án không thuộc câu hỏi này. Hãy tải lại trang và thử lại.',
        );
      }
      if (plan.toDeleteIds.length > 0 && question._count.answers > 0) {
        throw new ConflictException(
          'Câu hỏi đã có học viên trả lời nên không thể xóa phương án. Hãy giữ nguyên các phương án và chỉ sửa nội dung hoặc đáp án đúng.',
        );
      }
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.question.update({
        where: { id: questionId },
        data: {
          ...(dto.type !== undefined ? { type: dto.type } : {}),
          ...(dto.content !== undefined ? { content: dto.content.trim() } : {}),
          ...(dto.explanation !== undefined
            ? { explanation: dto.explanation?.trim() || null }
            : {}),
          ...(dto.points !== undefined ? { points: dto.points } : {}),
        },
      });
      if (touchOptions) {
        if (plan.toDeleteIds.length > 0) {
          await tx.answerOption.deleteMany({
            where: { id: { in: plan.toDeleteIds }, questionId },
          });
        }
        for (const opt of plan.toUpdate) {
          await tx.answerOption.update({
            where: { id: opt.id },
            data: {
              content: opt.content.trim(),
              isCorrect: Boolean(opt.isCorrect),
              orderIndex: opt.orderIndex,
            },
          });
        }
        if (plan.toCreate.length > 0) {
          await tx.answerOption.createMany({
            data: plan.toCreate.map((opt) => ({
              questionId,
              content: opt.content.trim(),
              isCorrect: Boolean(opt.isCorrect),
              orderIndex: opt.orderIndex,
            })),
          });
        }
      }
      return tx.question.findUniqueOrThrow({
        where: { id: questionId },
        include: { options: { orderBy: { orderIndex: 'asc' } } },
      });
    });

    await this.auditService.log({
      actorId,
      action: 'QUESTION_UPDATED',
      entityType: 'Question',
      entityId: questionId,
      metadata: {
        quizId: question.quizId,
        optionsCreated: touchOptions ? plan.toCreate.length : 0,
        optionsDeleted: touchOptions ? plan.toDeleteIds.length : 0,
      },
    });
    return updated;
  }

  async deleteQuestion(questionId: string, actorId?: string) {
    const question = await this.prisma.question.findUnique({
      where: { id: questionId },
    });
    if (!question) throw new NotFoundException('Không tìm thấy câu hỏi');
    // Deleting would cascade-delete learners' stored answers and break past attempts.
    const answered = await this.prisma.quizAnswer.count({
      where: { questionId },
    });
    if (answered > 0) {
      throw new ConflictException(
        `Câu hỏi đã có ${answered} lượt trả lời của học viên nên không thể xóa. Hãy sửa nội dung câu hỏi hoặc tạo bài kiểm tra mới.`,
      );
    }
    await this.prisma.question.delete({ where: { id: questionId } });
    await this.auditService.log({
      actorId,
      action: 'QUESTION_DELETED',
      entityType: 'Question',
      entityId: questionId,
      metadata: { quizId: question.quizId },
    });
    return { success: true };
  }

  async getMyQuizzes(userId: string) {
    const assignments = await this.prisma.courseAssignment.findMany({
      where: { userId, course: { status: 'PUBLISHED' } },
      include: {
        course: {
          include: {
            program: true,
            modules: {
              where: { isArchived: false },
              orderBy: { orderIndex: 'asc' },
              include: {
                quizzes: {
                  where: { isPublished: true },
                  include: {
                    _count: { select: { questions: true } },
                    attempts: {
                      where: { userId },
                      orderBy: { attemptNumber: 'desc' },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });
    return assignments;
  }

  async startAttempt(quizId: string, userId: string, roles: RoleCode[]) {
    const quiz = await this.prisma.quiz.findUnique({
      where: { id: quizId },
      include: {
        program: { select: { isPublished: true, isArchived: true } },
        module: {
          include: {
            course: { select: { id: true, status: true, isMandatory: true } },
            lessons: {
              where: {
                isArchived: false,
                isPublished: true,
                isMandatory: true,
              },
              include: { progresses: { where: { userId } } },
            },
          },
        },
        questions: {
          orderBy: { orderIndex: 'asc' },
          include: {
            options: { orderBy: { orderIndex: 'asc' } },
          },
        },
      },
    });

    if (!quiz) throw new NotFoundException('Không tìm thấy bài kiểm tra');

    const isPrivileged =
      roles.includes(RoleCode.ADMIN) ||
      roles.includes(RoleCode.HR_ADMIN) ||
      roles.includes(RoleCode.MENTOR);

    if (!isPrivileged) {
      const assigned = quiz.module
        ? await this.prisma.courseAssignment.findUnique({
            where: {
              courseId_userId: { courseId: quiz.module.course.id, userId },
            },
            select: { id: true },
          })
        : null;
      const problem = quizAccessProblem(quiz, Boolean(assigned));
      if (problem) throw new ForbiddenException(problem);
    }

    if (!isPrivileged && quiz.module?.requireLessonsBeforeQuiz) {
      const incomplete = quiz.module.lessons.some(
        (l) => l.progresses[0]?.status !== ProgressStatus.COMPLETED,
      );
      if (incomplete) {
        throw new ForbiddenException(
          'Bạn cần hoàn thành toàn bộ bài học bắt buộc trong module trước khi làm bài kiểm tra.',
        );
      }
    }

    if (quiz.questions.length === 0) {
      throw new BadRequestException('Bài kiểm tra chưa có câu hỏi nào.');
    }

    const existingAttempts = await this.prisma.quizAttempt.findMany({
      where: { quizId, userId },
      orderBy: { attemptNumber: 'asc' },
    });

    const activeAttempt = existingAttempts.find(
      (a) => a.status === QuizAttemptStatus.IN_PROGRESS,
    );
    if (activeAttempt) {
      if (!isAttemptExpired(activeAttempt.startedAt, quiz.timeLimitMinutes)) {
        return this.formatAttemptForLearner(activeAttempt.id, userId, roles);
      }
      // An abandoned, timed-out attempt is closed out (it still counts as a used attempt)
      // and shown as it is; starting another one is the learner's own choice.
      return this.submitAttempt(activeAttempt.id, userId, []);
    }

    const allowedAttempts =
      quiz.maxAttempts + extraAttemptsTotal(existingAttempts);
    if (existingAttempts.length >= allowedAttempts) {
      throw new ForbiddenException(
        `Bạn đã dùng hết ${allowedAttempts} lượt làm bài kiểm tra này.`,
      );
    }

    const maxScore = quiz.questions.reduce((sum, q) => sum + q.points, 0);
    const orderedQuestions = quiz.shuffleQuestions
      ? shuffleArray(quiz.questions)
      : quiz.questions;

    // Points are kept too: editing a question must not change an attempt under way
    const questionOrderJson = orderedQuestions.map((q) => ({
      questionId: q.id,
      points: q.points,
      optionIds: quiz.shuffleOptions
        ? shuffleArray(q.options).map((o) => o.id)
        : q.options.map((o) => o.id),
    }));

    const attempt = await this.prisma.quizAttempt.create({
      data: {
        quizId,
        userId,
        attemptNumber: existingAttempts.length + 1,
        status: QuizAttemptStatus.IN_PROGRESS,
        maxScore,
        questionOrderJson,
      },
    });

    await this.auditService.log({
      actorId: userId,
      action: 'QUIZ_ATTEMPT_STARTED',
      entityType: 'QuizAttempt',
      entityId: attempt.id,
      metadata: { quizId },
    });
    return this.formatAttemptForLearner(attempt.id, userId, roles);
  }

  async submitAttempt(
    attemptId: string,
    userId: string,
    answersInput: Array<{
      questionId: string;
      selectedOptionIds?: string[];
      essayText?: string;
    }>,
  ) {
    const attempt = await this.prisma.quizAttempt.findUnique({
      where: { id: attemptId },
      include: {
        quiz: {
          include: {
            module: true,
            questions: { include: { options: true } },
          },
        },
      },
    });

    if (!attempt) throw new NotFoundException('Không tìm thấy lượt làm bài');
    if (attempt.userId !== userId) {
      throw new ForbiddenException('Bạn không có quyền nộp bài của người khác');
    }
    if (attempt.status !== QuizAttemptStatus.IN_PROGRESS) {
      throw new BadRequestException('Lượt làm bài này đã được nộp trước đó');
    }

    // Server-side time limit. The client auto-submits at 0:00; the grace period covers
    // network delay. Anything later (closed tab, tampered timer) is graded with no answers.
    const timedOut = isAttemptExpired(
      attempt.startedAt,
      attempt.quiz.timeLimitMinutes,
    );
    if (timedOut) {
      answersInput = [];
    }

    const answerMap = new Map(answersInput.map((a) => [a.questionId, a]));

    let totalScore = 0;
    let hasEssay = false;
    const answerRecords: Array<{
      attemptId: string;
      questionId: string;
      selectedOptionIds: string[];
      essayText: string | null;
      isCorrect: boolean | null;
      pointsAwarded: number | null;
    }> = [];

    const questions = attemptQuestions(
      attempt.quiz.questions,
      attempt.questionOrderJson,
    );
    for (const q of questions) {
      const userAns = answerMap.get(q.id);
      const selectedIds = userAns?.selectedOptionIds ?? [];
      const essayText = userAns?.essayText?.trim() || null;

      if (q.type === QuestionType.ESSAY) {
        hasEssay = true;
        answerRecords.push({
          attemptId,
          questionId: q.id,
          selectedOptionIds: [],
          essayText,
          isCorrect: null,
          pointsAwarded: null,
        });
      } else {
        const scored = scoreObjectiveQuestion(
          q.type,
          q.points,
          q.options,
          selectedIds,
        );
        totalScore += scored.pointsAwarded;
        answerRecords.push({
          attemptId,
          questionId: q.id,
          selectedOptionIds: selectedIds,
          essayText: null,
          isCorrect: scored.isCorrect,
          pointsAwarded: scored.pointsAwarded,
        });
      }
    }

    const maxScore = questions.reduce((sum, q) => sum + q.points, 0) || 1;
    const percentage = Math.round((totalScore / maxScore) * 1000) / 10;
    const status = hasEssay
      ? QuizAttemptStatus.PENDING_REVIEW
      : QuizAttemptStatus.GRADED;
    // Rule 4.6: Essay questions must never auto-mark as passed before Mentor/Admin grades them
    const passed = hasEssay ? null : percentage >= attempt.quiz.passingScore;

    await this.prisma.$transaction(async (tx) => {
      await tx.quizAnswer.deleteMany({ where: { attemptId } });
      await tx.quizAnswer.createMany({ data: answerRecords });
      await tx.quizAttempt.update({
        where: { id: attemptId },
        data: {
          status,
          score: totalScore,
          maxScore,
          percentage,
          passed,
          submittedAt: new Date(),
          ...(hasEssay ? {} : { gradedAt: new Date() }),
        },
      });
    });

    await this.auditService.log({
      actorId: userId,
      action: 'QUIZ_ATTEMPT_SUBMITTED',
      entityType: 'QuizAttempt',
      entityId: attemptId,
      metadata: { quizId: attempt.quizId, timedOut },
    });
    if (!hasEssay && attempt.quiz.module) {
      await this.progressService.recalculateCourseAssignment(
        userId,
        attempt.quiz.module.courseId,
      );
    }

    await this.notificationsService.create({
      userId,
      type: NotificationType.QUIZ_RESULT,
      title: hasEssay
        ? 'Đã nộp bài kiểm tra — chờ chấm tự luận'
        : `Kết quả kiểm tra: ${attempt.quiz.title}`,
      message: timedOut
        ? `Lượt làm bài "${attempt.quiz.title}" đã quá thời gian ${attempt.quiz.timeLimitMinutes} phút nên được ghi nhận không có câu trả lời.`
        : hasEssay
          ? `Bài làm "${attempt.quiz.title}" đã được ghi nhận và đang chờ Mentor/Admin chấm câu tự luận.`
          : `Bạn đạt ${percentage}% (${passed ? 'ĐẠT' : 'CHƯA ĐẠT'} — yêu cầu ${attempt.quiz.passingScore}%).`,
      linkUrl: `/quizzes/attempts/${attemptId}`,
    });

    return this.formatAttemptForLearner(attemptId, userId, [RoleCode.LEARNER]);
  }

  async gradeEssayAttempt(
    attemptId: string,
    graderId: string,
    grades: Array<{
      questionId: string;
      pointsAwarded: number;
      graderComment?: string;
    }>,
  ) {
    const attempt = await this.prisma.quizAttempt.findUnique({
      where: { id: attemptId },
      include: {
        quiz: { include: { module: true } },
        answers: { include: { question: true } },
      },
    });
    if (!attempt) throw new NotFoundException('Không tìm thấy lượt làm bài');
    if (attempt.status === QuizAttemptStatus.IN_PROGRESS) {
      throw new BadRequestException(
        'Học viên chưa nộp bài, chưa thể chấm điểm',
      );
    }
    // Grading closes the attempt, so points for a question it does not hold must not pass
    const answered = new Set(attempt.answers.map((a) => a.questionId));
    if (grades.some((g) => !answered.has(g.questionId))) {
      throw new BadRequestException(
        'Có câu được chấm không thuộc bài làm này, hãy tải lại trang rồi thử lại',
      );
    }

    const gradeMap = new Map(grades.map((g) => [g.questionId, g]));
    // Marked against the points the attempt started with
    const pointsOf = new Map(
      attemptQuestions(
        attempt.answers.map((a) => ({
          ...a.question,
          options: [] as Array<{ id: string }>,
        })),
        attempt.questionOrderJson,
      ).map((q) => [q.id, q.points]),
    );

    await this.prisma.$transaction(async (tx) => {
      for (const ans of attempt.answers) {
        const g = gradeMap.get(ans.questionId);
        if (g) {
          const points = pointsOf.get(ans.questionId) ?? ans.question.points;
          const clamped = Math.max(0, Math.min(points, g.pointsAwarded));
          await tx.quizAnswer.update({
            where: { id: ans.id },
            data: {
              pointsAwarded: clamped,
              isCorrect: clamped >= points * 0.5,
              graderComment: g.graderComment ?? null,
            },
          });
        }
      }

      const refreshedAnswers = await tx.quizAnswer.findMany({
        where: { attemptId },
      });
      const totalScore = refreshedAnswers.reduce(
        (sum, a) => sum + (a.pointsAwarded ?? 0),
        0,
      );
      const maxScore = attempt.maxScore || 1;
      const percentage = Math.round((totalScore / maxScore) * 1000) / 10;
      const passed = percentage >= attempt.quiz.passingScore;

      await tx.quizAttempt.update({
        where: { id: attemptId },
        data: {
          score: totalScore,
          percentage,
          passed,
          status: QuizAttemptStatus.GRADED,
          gradedAt: new Date(),
          gradedById: graderId,
        },
      });
    });

    if (attempt.quiz.module) {
      await this.progressService.recalculateCourseAssignment(
        attempt.userId,
        attempt.quiz.module.courseId,
      );
    }

    await this.notificationsService.create({
      userId: attempt.userId,
      type: NotificationType.QUIZ_RESULT,
      title: `Đã có điểm bài kiểm tra: ${attempt.quiz.title}`,
      message: 'Mentor/Admin đã chấm xong phần tự luận của bạn.',
      linkUrl: `/quizzes/attempts/${attemptId}`,
    });

    await this.auditService.log({
      actorId: graderId,
      action: 'QUIZ_ESSAY_GRADED',
      entityType: 'QuizAttempt',
      entityId: attemptId,
    });

    return this.formatAttemptForLearner(attemptId, graderId, [RoleCode.ADMIN]);
  }

  async grantExtraAttempts(
    quizId: string,
    userId: string,
    extra: number,
    actorId: string,
  ) {
    const attempts = await this.prisma.quizAttempt.findMany({
      where: { quizId, userId },
      orderBy: { attemptNumber: 'desc' },
    });
    const latest = attempts[0];
    if (!latest) {
      throw new NotFoundException('Học viên chưa có lượt làm bài nào');
    }
    const updated = await this.prisma.quizAttempt.update({
      where: { id: latest.id },
      data: {
        extraAttemptsGranted: extraAttemptsTotal(attempts) + Math.max(1, extra),
      },
    });
    await this.auditService.log({
      actorId,
      action: 'QUIZ_EXTRA_ATTEMPTS_GRANTED',
      entityType: 'Quiz',
      entityId: quizId,
      metadata: { targetUserId: userId, extra },
    });
    return updated;
  }

  async listPendingReview() {
    return this.prisma.quizAttempt.findMany({
      where: { status: QuizAttemptStatus.PENDING_REVIEW },
      include: {
        user: { select: { id: true, fullName: true, email: true } },
        quiz: {
          include: {
            module: {
              include: { course: { select: { id: true, title: true } } },
            },
          },
        },
      },
      orderBy: { submittedAt: 'asc' },
    });
  }

  /** Attempts graded by a person (essay grading sets gradedById), newest first. */
  async listReviewed(limit = 50) {
    return this.prisma.quizAttempt.findMany({
      where: {
        status: QuizAttemptStatus.GRADED,
        gradedById: { not: null },
      },
      include: {
        user: { select: { id: true, fullName: true, email: true } },
        gradedBy: { select: { id: true, fullName: true } },
        quiz: {
          include: {
            module: {
              include: { course: { select: { id: true, title: true } } },
            },
          },
        },
      },
      orderBy: { gradedAt: 'desc' },
      take: limit,
    });
  }

  async formatAttemptForLearner(
    attemptId: string,
    requesterId: string,
    requesterRoles: RoleCode[],
  ) {
    const attempt = await this.prisma.quizAttempt.findUnique({
      where: { id: attemptId },
      include: {
        user: { select: { id: true, fullName: true, email: true } },
        quiz: {
          include: {
            module: {
              include: { course: { select: { id: true, title: true } } },
            },
            questions: {
              orderBy: { orderIndex: 'asc' },
              include: { options: { orderBy: { orderIndex: 'asc' } } },
            },
          },
        },
        answers: true,
      },
    });
    if (!attempt) throw new NotFoundException('Không tìm thấy lượt làm bài');

    const isPrivileged =
      requesterRoles.includes(RoleCode.ADMIN) ||
      requesterRoles.includes(RoleCode.HR_ADMIN) ||
      requesterRoles.includes(RoleCode.MENTOR);

    if (!isPrivileged && attempt.userId !== requesterId) {
      throw new ForbiddenException(
        'Không có quyền xem bài làm của học viên khác',
      );
    }

    const allAttempts = await this.prisma.quizAttempt.findMany({
      where: { quizId: attempt.quizId, userId: attempt.userId },
      select: { status: true, extraAttemptsGranted: true },
    });
    const revealed =
      isPrivileged ||
      canRevealAnswers(
        attempt.quiz.showAnswerPolicy,
        attempt.status,
        allAttempts,
        attempt.quiz.maxAttempts,
      );

    const sanitizedQuestions = attemptQuestions(
      attempt.quiz.questions,
      attempt.questionOrderJson,
    ).map((q) => ({
      id: q.id,
      type: q.type,
      content: q.content,
      points: q.points,
      explanation: revealed ? q.explanation : null,
      options: q.options.map((o) => ({
        id: o.id,
        content: o.content,
        orderIndex: o.orderIndex,
        ...(revealed ? { isCorrect: o.isCorrect } : {}),
      })),
    }));

    return {
      ...attempt,
      answers: revealed
        ? attempt.answers
        : hideAnswerResults(attempt.answers, attempt.quiz.questions),
      canRevealAnswers: revealed,
      quiz: {
        ...attempt.quiz,
        questions: sanitizedQuestions,
      },
    };
  }
}
