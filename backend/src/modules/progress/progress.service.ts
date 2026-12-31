import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { LessonType, ProgressStatus, SubmissionStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { SettingsService } from '../settings/settings.service';
import {
  confirmProblem,
  evaluateModuleCompletion,
  videoDurationSeconds,
} from './progress.rules';

/** Fastest playback speed we credit as real watching. */
const MAX_PLAYBACK_RATE = 2;
/** Headroom per report: the client heartbeat runs every 5s, plus network jitter. */
const VIDEO_HEARTBEAT_SLACK_SECONDS = 10;

@Injectable()
export class ProgressService {
  private readonly logger = new Logger(ProgressService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly settingsService: SettingsService,
  ) {}

  async recordVideoProgress(
    userId: string,
    lessonId: string,
    dto: {
      watchedSeconds: number;
      lastPositionSeconds: number;
      durationSeconds?: number;
    },
  ) {
    const lesson = await this.prisma.lesson.findUnique({
      where: { id: lessonId },
      include: {
        module: true,
        mediaAsset: { select: { durationSeconds: true } },
      },
    });
    if (!lesson) throw new NotFoundException('Không tìm thấy bài học');
    if (lesson.type !== LessonType.VIDEO) {
      throw new BadRequestException('Bài học này không phải video');
    }

    const minPercent = await this.settingsService.getNumber(
      'VIDEO_COMPLETION_PERCENT',
      80,
    );

    const existing = await this.prisma.lessonProgress.findUnique({
      where: { userId_lessonId: { userId, lessonId } },
    });

    const effectiveDuration = videoDurationSeconds(
      lesson.mediaAsset?.durationSeconds,
      dto.durationSeconds,
      lesson.estimatedMinutes,
    );

    // Watched time may only grow as fast as real time passes (2x playback allowed), so a
    // client cannot jump straight to "watched" by posting a large watchedSeconds value.
    const previousWatched = existing?.watchedSeconds ?? 0;
    const elapsedSec = existing
      ? Math.max(0, (Date.now() - existing.updatedAt.getTime()) / 1000)
      : 0;
    const allowedGain = Math.ceil(
      elapsedSec * MAX_PLAYBACK_RATE + VIDEO_HEARTBEAT_SLACK_SECONDS,
    );
    const reported = Math.max(0, Math.round(Number(dto.watchedSeconds) || 0));
    const maxWatched = Math.max(
      previousWatched,
      Math.min(reported, previousWatched + allowedGain),
    );
    const pct = Math.min(
      100,
      effectiveDuration > 0 ? (maxWatched / effectiveDuration) * 100 : 0,
    );
    const alreadyCompleted = existing?.status === ProgressStatus.COMPLETED;
    const isCompleted = alreadyCompleted || pct >= minPercent;

    const now = new Date();
    const progress = await this.prisma.lessonProgress.upsert({
      where: { userId_lessonId: { userId, lessonId } },
      update: {
        watchedSeconds: maxWatched,
        watchedPercent: Math.max(existing?.watchedPercent ?? 0, pct),
        lastPositionSeconds: Math.max(0, Math.round(dto.lastPositionSeconds)),
        status: isCompleted
          ? ProgressStatus.COMPLETED
          : ProgressStatus.IN_PROGRESS,
        startedAt: existing?.startedAt ?? now,
        completedAt: isCompleted ? (existing?.completedAt ?? now) : null,
      },
      create: {
        userId,
        lessonId,
        watchedSeconds: maxWatched,
        watchedPercent: pct,
        lastPositionSeconds: Math.max(0, Math.round(dto.lastPositionSeconds)),
        status: isCompleted
          ? ProgressStatus.COMPLETED
          : ProgressStatus.IN_PROGRESS,
        startedAt: now,
        completedAt: isCompleted ? now : null,
      },
    });

    await this.recalculateCourseAssignment(userId, lesson.module.courseId);
    return progress;
  }

  async markPdfOpened(userId: string, lessonId: string) {
    const lesson = await this.prisma.lesson.findUnique({
      where: { id: lessonId },
      include: { module: true },
    });
    if (!lesson) throw new NotFoundException('Không tìm thấy bài học');

    const requireConfirm = await this.settingsService.getBoolean(
      'PDF_REQUIRE_CONFIRM',
      true,
    );

    const existing = await this.prisma.lessonProgress.findUnique({
      where: { userId_lessonId: { userId, lessonId } },
    });

    const now = new Date();
    const shouldComplete =
      existing?.status === ProgressStatus.COMPLETED ||
      (lesson.type === LessonType.PDF && !requireConfirm);

    const progress = await this.prisma.lessonProgress.upsert({
      where: { userId_lessonId: { userId, lessonId } },
      update: {
        pdfOpenedAt: existing?.pdfOpenedAt ?? now,
        startedAt: existing?.startedAt ?? now,
        status: shouldComplete
          ? ProgressStatus.COMPLETED
          : ProgressStatus.IN_PROGRESS,
        completedAt: shouldComplete ? (existing?.completedAt ?? now) : null,
      },
      create: {
        userId,
        lessonId,
        pdfOpenedAt: now,
        startedAt: now,
        status: shouldComplete
          ? ProgressStatus.COMPLETED
          : ProgressStatus.IN_PROGRESS,
        completedAt: shouldComplete ? now : null,
      },
    });

    await this.recalculateCourseAssignment(userId, lesson.module.courseId);
    return progress;
  }

  async confirmPdfCompleted(userId: string, lessonId: string) {
    const lesson = await this.prisma.lesson.findUnique({
      where: { id: lessonId },
      include: { module: true },
    });
    if (!lesson) throw new NotFoundException('Không tìm thấy bài học');
    const problem = confirmProblem(lesson);
    if (problem) throw new BadRequestException(problem);

    const now = new Date();
    const existing = await this.prisma.lessonProgress.findUnique({
      where: { userId_lessonId: { userId, lessonId } },
    });

    const progress = await this.prisma.lessonProgress.upsert({
      where: { userId_lessonId: { userId, lessonId } },
      update: {
        pdfOpenedAt: existing?.pdfOpenedAt ?? now,
        startedAt: existing?.startedAt ?? now,
        confirmedCompleted: true,
        status: ProgressStatus.COMPLETED,
        completedAt: existing?.completedAt ?? now,
      },
      create: {
        userId,
        lessonId,
        pdfOpenedAt: now,
        startedAt: now,
        confirmedCompleted: true,
        status: ProgressStatus.COMPLETED,
        completedAt: now,
      },
    });

    await this.recalculateCourseAssignment(userId, lesson.module.courseId);
    return progress;
  }

  /**
   * After the curriculum or the learners of a course change. A finished course stays
   * finished; someone who has not started anything has nothing to recount.
   */
  async recalculateCourse(courseId: string, userIds?: string[]) {
    const inCourse = { module: { courseId } };
    const rows = await this.prisma.courseAssignment.findMany({
      where: {
        courseId,
        status: { not: ProgressStatus.COMPLETED },
        ...(userIds ? { userId: { in: userIds } } : {}),
        user: {
          OR: [
            { lessonProgresses: { some: { lesson: inCourse } } },
            { quizAttempts: { some: { quiz: inCourse } } },
            { submissions: { some: { assignment: inCourse } } },
          ],
        },
      },
      select: { userId: true },
    });
    for (const { userId } of rows) {
      await this.recalculateCourseAssignment(userId, courseId);
    }
  }

  /** Runs after the request is answered: a large course takes a while on a remote database. */
  recalculateCourseLater(courseId: string) {
    this.recalculateCourse(courseId).catch((error) =>
      this.logger.error(`Không tính lại được tiến độ khóa ${courseId}`, error),
    );
  }

  async recalculateCourseAssignment(userId: string, courseId: string) {
    const course = await this.prisma.course.findUnique({
      where: { id: courseId },
      include: {
        modules: {
          where: { isArchived: false },
          orderBy: { orderIndex: 'asc' },
          include: {
            lessons: {
              where: { isArchived: false, isPublished: true },
              include: {
                progresses: { where: { userId } },
              },
            },
            quizzes: {
              where: { isPublished: true },
              include: {
                attempts: { where: { userId } },
              },
            },
            assignments: {
              include: {
                submissions: { where: { userId } },
              },
            },
          },
        },
      },
    });
    if (!course) return null;

    const mandatoryModules = course.modules.filter((m) => m.isMandatory);
    const targetModules =
      mandatoryModules.length > 0 ? mandatoryModules : course.modules;

    if (targetModules.length === 0) return null;

    let completedModules = 0;
    let startedAny = false;

    for (const mod of targetModules) {
      const mandatoryLessons = mod.lessons.filter((l) => l.isMandatory);
      const lessonStatuses = mandatoryLessons.map(
        (l) => l.progresses[0]?.status ?? ProgressStatus.NOT_STARTED,
      );
      if (
        mod.lessons.some(
          (l) =>
            l.progresses[0] &&
            l.progresses[0].status !== ProgressStatus.NOT_STARTED,
        )
      ) {
        startedAny = true;
      }

      const mandatoryQuizzes = mod.quizzes.filter((q) => q.isMandatory);
      const quizzesPassed = mandatoryQuizzes.map((q) =>
        q.attempts.some((a) => a.passed === true),
      );
      if (mod.quizzes.some((q) => q.attempts.length > 0)) {
        startedAny = true;
      }

      const mandatoryAssignments = mod.assignments.filter((a) => a.isMandatory);
      const assignmentsPassed = mandatoryAssignments.map((a) =>
        a.submissions.some((s) => s.status === SubmissionStatus.PASSED),
      );

      const modCompleted = evaluateModuleCompletion({
        mandatoryLessonStatuses: lessonStatuses,
        mandatoryQuizzesPassed: quizzesPassed,
        mandatoryAssignmentsPassed: assignmentsPassed,
      });

      if (modCompleted) completedModules++;
    }

    const progressPct = Math.round(
      (completedModules / targetModules.length) * 100,
    );
    const allDone = completedModules === targetModules.length;

    const assignment = await this.prisma.courseAssignment.findUnique({
      where: { courseId_userId: { courseId, userId } },
    });

    if (assignment) {
      const isOverdue =
        !allDone &&
        assignment.deadline !== null &&
        assignment.deadline.getTime() < Date.now();
      const status = allDone
        ? ProgressStatus.COMPLETED
        : isOverdue
          ? ProgressStatus.OVERDUE
          : startedAny
            ? ProgressStatus.IN_PROGRESS
            : ProgressStatus.NOT_STARTED;

      await this.prisma.courseAssignment.update({
        where: { id: assignment.id },
        data: {
          progressPct,
          status,
          completedAt: allDone ? (assignment.completedAt ?? new Date()) : null,
        },
      });
    }

    return {
      progressPct,
      completedModules,
      totalModules: targetModules.length,
      allDone,
    };
  }

  async getMyProgressOverview(userId: string) {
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
                lessons: {
                  where: { isArchived: false, isPublished: true },
                  orderBy: { orderIndex: 'asc' },
                  include: { progresses: { where: { userId } } },
                },
                quizzes: {
                  where: { isPublished: true },
                  include: {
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
      orderBy: [{ deadline: 'asc' }, { createdAt: 'desc' }],
    });

    return assignments;
  }
}
