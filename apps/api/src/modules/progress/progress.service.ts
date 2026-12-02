import { Injectable, NotFoundException } from '@nestjs/common';
import { LessonType, ProgressStatus, SubmissionStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { SettingsService } from '../settings/settings.service';
import { evaluateModuleCompletion } from './progress.rules';

/** Fastest playback speed we credit as real watching. */
const MAX_PLAYBACK_RATE = 2;
/** Headroom per report: the client heartbeat runs every 5s, plus network jitter. */
const VIDEO_HEARTBEAT_SLACK_SECONDS = 10;

@Injectable()
export class ProgressService {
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
      include: { module: true },
    });
    if (!lesson) throw new NotFoundException('Không tìm thấy bài học');

    const minPercent = await this.settingsService.getNumber(
      'VIDEO_COMPLETION_PERCENT',
      80,
    );

    const existing = await this.prisma.lessonProgress.findUnique({
      where: { userId_lessonId: { userId, lessonId } },
    });

    const effectiveDuration =
      dto.durationSeconds && dto.durationSeconds > 0
        ? dto.durationSeconds
        : lesson.estimatedMinutes * 60;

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
      where: { userId },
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
