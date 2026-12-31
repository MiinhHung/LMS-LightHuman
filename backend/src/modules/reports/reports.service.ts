import { Injectable } from '@nestjs/common';
import {
  CourseStatus,
  Prisma,
  ProgramType,
  ProgressStatus,
  QuizAttemptStatus,
  RegistrationStatus,
  TrainingSessionStatus,
} from '@prisma/client';
import * as XLSX from 'xlsx';
import { PrismaService } from '../../prisma/prisma.service';
import {
  ATTEMPT_LABELS,
  ATTENDANCE_LABELS,
  PROGRESS_LABELS,
  REGISTRATION_LABELS,
  gradedAttemptFilter,
  isAssignmentOverdue,
  isStillStudying,
  reportedProgressStatus,
  selectAttention,
} from './reports.rules';

/** The dashboard lists the most urgent learners; `attentionTotal` tells how many there are. */
const MAX_ATTENTION = 20;

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  async getLearnerDashboard(userId: string) {
    const [assignments, attempts, registrations, notifications] =
      await Promise.all([
        this.prisma.courseAssignment.findMany({
          where: { userId, course: { status: CourseStatus.PUBLISHED } },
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
          orderBy: [{ deadline: 'asc' }, { updatedAt: 'desc' }],
        }),
        this.prisma.quizAttempt.findMany({
          where: { userId, status: { not: QuizAttemptStatus.IN_PROGRESS } },
          include: { quiz: { select: { id: true, title: true } } },
          orderBy: { submittedAt: 'desc' },
          take: 10,
        }),
        this.prisma.trainingRegistration.findMany({
          where: {
            userId,
            status: {
              in: [
                RegistrationStatus.CONFIRMED,
                RegistrationStatus.PENDING,
                RegistrationStatus.WAITLISTED,
              ],
            },
            session: {
              sessionDate: { gte: new Date(Date.now() - 86400000) },
              status: { not: TrainingSessionStatus.CANCELLED },
            },
          },
          include: {
            session: {
              include: { trainer: { select: { id: true, fullName: true } } },
            },
          },
          orderBy: { session: { sessionDate: 'asc' } },
          take: 5,
        }),
        this.prisma.notification.findMany({
          where: { userId },
          orderBy: { createdAt: 'desc' },
          take: 5,
        }),
      ]);

    const totalAssigned = assignments.length;
    const completed = assignments.filter(
      (a) => a.status === ProgressStatus.COMPLETED,
    ).length;
    const inProgress = assignments.filter(
      (a) => a.status === ProgressStatus.IN_PROGRESS,
    ).length;
    const now = new Date();
    const overdue = assignments.filter((a) =>
      isAssignmentOverdue(a, now),
    ).length;
    const notStarted = totalAssigned - completed - inProgress;
    const overallProgressPct =
      totalAssigned > 0
        ? Math.round(
            assignments.reduce((sum, a) => sum + a.progressPct, 0) /
              totalAssigned,
          )
        : 0;

    // Determine next lesson & pending quizzes
    let nextLesson: {
      courseId: string;
      courseTitle: string;
      lessonId: string;
      lessonTitle: string;
      type: string;
    } | null = null;
    const pendingQuizzes: Array<{
      quizId: string;
      title: string;
      courseId: string;
      courseTitle: string;
    }> = [];

    for (const a of assignments) {
      for (const mod of a.course.modules) {
        for (const lesson of mod.lessons) {
          const st = lesson.progresses[0]?.status ?? ProgressStatus.NOT_STARTED;
          if (!nextLesson && st !== ProgressStatus.COMPLETED) {
            nextLesson = {
              courseId: a.courseId,
              courseTitle: a.course.title,
              lessonId: lesson.id,
              lessonTitle: lesson.title,
              type: lesson.type,
            };
          }
        }
        for (const q of mod.quizzes) {
          const hasPassed = q.attempts.some((att) => att.passed === true);
          if (!hasPassed) {
            pendingQuizzes.push({
              quizId: q.id,
              title: q.title,
              courseId: a.courseId,
              courseTitle: a.course.title,
            });
          }
        }
      }
    }

    return {
      summary: {
        totalAssigned,
        completed,
        inProgress,
        notStarted,
        overdue,
        overallProgressPct,
      },
      assignments,
      nextLesson,
      pendingQuizzes: pendingQuizzes.slice(0, 6),
      recentAttempts: attempts,
      upcomingSessions: registrations,
      recentNotifications: notifications,
    };
  }

  async getAdminDashboard(query: {
    departmentId?: string;
    courseId?: string;
    programType?: ProgramType;
    from?: string;
    to?: string;
  }) {
    const assignmentWhere: Prisma.CourseAssignmentWhereInput = {};
    if (query.courseId) assignmentWhere.courseId = query.courseId;
    if (query.programType) {
      assignmentWhere.course = { program: { type: query.programType } };
    }
    if (query.departmentId) {
      assignmentWhere.user = {
        profile: { departmentId: query.departmentId },
      };
    }
    if (query.from || query.to) {
      assignmentWhere.createdAt = {
        ...(query.from ? { gte: new Date(query.from) } : {}),
        ...(query.to ? { lte: new Date(query.to) } : {}),
      };
    }

    const [
      totalEmployees,
      assignments,
      gradedAttempts,
      upcomingSessions,
      courses,
    ] = await Promise.all([
      this.prisma.user.count({
        where: {
          isActive: true,
          ...(query.departmentId
            ? { profile: { departmentId: query.departmentId } }
            : {}),
        },
      }),
      this.prisma.courseAssignment.findMany({
        where: assignmentWhere,
        include: {
          user: {
            select: {
              id: true,
              fullName: true,
              email: true,
              isActive: true,
              profile: { include: { department: true } },
            },
          },
          course: {
            select: {
              id: true,
              title: true,
              status: true,
              program: { select: { id: true, title: true, type: true } },
            },
          },
        },
      }),
      this.prisma.quizAttempt.findMany({
        where: gradedAttemptFilter(query),
        select: { percentage: true, passed: true },
      }),
      this.prisma.trainingSession.findMany({
        where: {
          sessionDate: { gte: new Date() },
          status: {
            in: [TrainingSessionStatus.OPEN, TrainingSessionStatus.FULL],
          },
        },
        include: {
          _count: { select: { registrations: true } },
        },
        orderBy: { sessionDate: 'asc' },
        take: 10,
      }),
      this.prisma.course.findMany({
        where: { status: 'PUBLISHED' },
        include: {
          program: true,
          assignments: {
            where: query.departmentId
              ? { user: { profile: { departmentId: query.departmentId } } }
              : {},
          },
        },
      }),
    ]);

    // Section 9.3: Only count valid assigned learners in denominator
    const assignedLearnerIds = new Set(assignments.map((a) => a.userId));
    const totalAssignments = assignments.length;
    const completedAssignments = assignments.filter(
      (a) => a.status === ProgressStatus.COMPLETED,
    ).length;
    const inProgressAssignments = assignments.filter(
      (a) => a.status === ProgressStatus.IN_PROGRESS,
    ).length;
    const notStartedAssignments = assignments.filter(
      (a) => a.status === ProgressStatus.NOT_STARTED,
    ).length;
    const now = new Date();
    const studying = assignments.filter(isStillStudying);
    const overdue = studying.filter((a) => isAssignmentOverdue(a, now));

    const avgQuizScore =
      gradedAttempts.length > 0
        ? Math.round(
            (gradedAttempts.reduce((s, a) => s + (a.percentage ?? 0), 0) /
              gradedAttempts.length) *
              10,
          ) / 10
        : 0;
    const quizPassRate =
      gradedAttempts.length > 0
        ? Math.round(
            (gradedAttempts.filter((a) => a.passed).length /
              gradedAttempts.length) *
              1000,
          ) / 10
        : 0;

    const courseStats = courses.map((c) => {
      const assigned = c.assignments.length;
      const done = c.assignments.filter(
        (a) => a.status === ProgressStatus.COMPLETED,
      ).length;
      return {
        courseId: c.id,
        title: c.title,
        programType: c.program.type,
        assignedCount: assigned,
        completedCount: done,
        completionRate: assigned > 0 ? Math.round((done / assigned) * 100) : 0,
      };
    });

    const attention = selectAttention(studying, now);
    const attentionLearners = attention
      .slice(0, MAX_ATTENTION)
      .map((a) => ({ ...a, overdue: isAssignmentOverdue(a, now) }));

    return {
      overview: {
        totalEmployees,
        assignedLearnersCount: assignedLearnerIds.size,
        totalAssignments,
        completedAssignments,
        inProgressAssignments,
        notStartedAssignments,
        overdueAssignments: overdue.length,
        // The attention list is capped, so the people behind the figure are counted here
        overdueLearnersCount: new Set(overdue.map((a) => a.userId)).size,
        overallCompletionRate:
          totalAssignments > 0
            ? Math.round((completedAssignments / totalAssignments) * 100)
            : 0,
        avgQuizScore,
        quizPassRate,
        upcomingSessionsCount: upcomingSessions.length,
        formulaNote:
          'Tỷ lệ hoàn thành = Số lượt hoàn thành / Tổng số lượt được giao hợp lệ (không tính nhân sự chưa được giao vào mẫu số).',
      },
      courseStats,
      attentionLearners,
      attentionTotal: attention.length,
      upcomingSessions,
      assignments,
    };
  }

  async exportReport(
    type: 'progress' | 'quiz' | 'sessions' | 'onboarding',
    format: 'xlsx' | 'csv',
  ) {
    let rows: Array<Record<string, unknown>> = [];

    if (type === 'progress' || type === 'onboarding') {
      const data = await this.prisma.courseAssignment.findMany({
        where:
          type === 'onboarding'
            ? { course: { program: { type: ProgramType.ONBOARDING } } }
            : {},
        include: {
          user: { include: { profile: { include: { department: true } } } },
          course: { include: { program: true } },
        },
        orderBy: { updatedAt: 'desc' },
      });
      const now = new Date();
      rows = data.map((a, idx) => ({
        STT: idx + 1,
        'Họ tên': a.user.fullName,
        Email: a.user.email,
        'Phòng ban': a.user.profile?.department?.name || '',
        'Chương trình': a.course.program.title,
        'Khóa học': a.course.title,
        'Tiến độ (%)': a.progressPct,
        'Trạng thái': PROGRESS_LABELS[reportedProgressStatus(a, now)],
        'Hạn hoàn thành': a.deadline
          ? a.deadline.toLocaleDateString('vi-VN')
          : '',
        'Hoàn thành lúc': a.completedAt
          ? a.completedAt.toLocaleDateString('vi-VN')
          : '',
      }));
    } else if (type === 'quiz') {
      const attempts = await this.prisma.quizAttempt.findMany({
        include: {
          user: true,
          quiz: { include: { module: { include: { course: true } } } },
        },
        orderBy: { startedAt: 'desc' },
      });
      rows = attempts.map((at, idx) => ({
        STT: idx + 1,
        'Học viên': at.user.fullName,
        Email: at.user.email,
        'Khóa học': at.quiz.module?.course.title || '',
        'Bài kiểm tra': at.quiz.title,
        'Lần thứ': at.attemptNumber,
        'Điểm (%)': at.percentage ?? '',
        'Kết quả':
          at.passed === true
            ? 'Đạt'
            : at.passed === false
              ? 'Chưa đạt'
              : ATTEMPT_LABELS[at.status],
        'Nộp lúc': at.submittedAt ? at.submittedAt.toLocaleString('vi-VN') : '',
      }));
    } else if (type === 'sessions') {
      const regs = await this.prisma.trainingRegistration.findMany({
        include: {
          user: true,
          session: { include: { attendances: true } },
        },
        orderBy: { registeredAt: 'desc' },
      });
      rows = regs.map((r, idx) => {
        const att = r.session.attendances.find((a) => a.userId === r.userId);
        return {
          STT: idx + 1,
          'Lớp Training': r.session.title,
          'Ngày tổ chức': r.session.sessionDate.toLocaleDateString('vi-VN'),
          'Học viên': r.user.fullName,
          Email: r.user.email,
          'Trạng thái ĐK': REGISTRATION_LABELS[r.status],
          'Điểm danh': att ? ATTENDANCE_LABELS[att.status] : 'Chưa điểm danh',
        };
      });
    }

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'BaoCao');

    if (format === 'csv') {
      const csv = XLSX.utils.sheet_to_csv(ws);
      return Buffer.from('\uFEFF' + csv, 'utf8');
    }
    return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
  }
}
