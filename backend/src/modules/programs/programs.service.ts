import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  AssignmentType,
  CourseStatus,
  LessonType,
  NotificationType,
  Prisma,
  ProgramType,
  RoleCode,
} from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../../prisma/prisma.service';
import { ProgressService } from '../progress/progress.service';

import {
  UpdateCourseDto,
  UpdateLessonDto,
  UpdateModuleDto,
} from './dto/programs.dto';
import { makeSlug } from './programs.rules';

@Injectable()
export class ProgramsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    private readonly notificationsService: NotificationsService,
    private readonly progressService: ProgressService,
  ) {}

  // ---- PROGRAMS ----
  /** `learnerId` narrows the list to what that learner may open. */
  async listPrograms(
    type?: ProgramType,
    includeDraft = false,
    learnerId?: string,
  ) {
    return this.prisma.learningProgram.findMany({
      where: {
        isArchived: false,
        ...(type ? { type } : {}),
        ...(includeDraft ? {} : { isPublished: true }),
      },
      include: {
        courses: {
          where: includeDraft
            ? {}
            : {
                status: CourseStatus.PUBLISHED,
                ...(learnerId
                  ? {
                      OR: [
                        { isMandatory: false },
                        { assignments: { some: { userId: learnerId } } },
                      ],
                    }
                  : {}),
              },
          orderBy: { sortOrder: 'asc' },
          include: {
            _count: { select: { modules: true, assignments: true } },
          },
        },
        quizzes: { where: learnerId ? { isPublished: true } : {} },
      },
      orderBy: { sortOrder: 'asc' },
    });
  }

  async createProgram(
    dto: {
      title: string;
      description?: string;
      type: ProgramType;
      isPublished?: boolean;
      sortOrder?: number;
    },
    actorId: string,
  ) {
    const program = await this.prisma.learningProgram.create({
      data: {
        title: dto.title.trim(),
        slug: makeSlug(dto.title),
        description: dto.description ?? null,
        type: dto.type,
        isPublished: dto.isPublished ?? false,
        sortOrder: dto.sortOrder ?? 0,
      },
    });
    await this.auditService.log({
      actorId,
      action: 'PROGRAM_CREATED',
      entityType: 'LearningProgram',
      entityId: program.id,
    });
    return program;
  }

  async updateProgram(
    id: string,
    dto: {
      title?: string;
      description?: string;
      isPublished?: boolean;
      isArchived?: boolean;
      sortOrder?: number;
    },
    actorId: string,
  ) {
    const existing = await this.prisma.learningProgram.findUnique({
      where: { id },
    });
    if (!existing) throw new NotFoundException('Không tìm thấy chương trình');

    const updated = await this.prisma.learningProgram.update({
      where: { id },
      data: {
        ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description }
          : {}),
        ...(dto.isPublished !== undefined
          ? { isPublished: dto.isPublished }
          : {}),
        ...(dto.isArchived !== undefined ? { isArchived: dto.isArchived } : {}),
        ...(dto.sortOrder !== undefined ? { sortOrder: dto.sortOrder } : {}),
      },
    });
    await this.auditService.log({
      actorId,
      action: 'PROGRAM_UPDATED',
      entityType: 'LearningProgram',
      entityId: id,
    });
    return updated;
  }

  // ---- COURSES ----
  async listCourses(query: {
    programId?: string;
    programType?: ProgramType;
    status?: CourseStatus;
    category?: string;
    q?: string;
    userId: string;
    roles: RoleCode[];
  }) {
    const isAdminOrHr =
      query.roles.includes(RoleCode.ADMIN) ||
      query.roles.includes(RoleCode.HR_ADMIN);
    const isMentor = query.roles.includes(RoleCode.MENTOR);

    const where: Prisma.CourseWhereInput = {};
    if (query.programId) where.programId = query.programId;
    if (query.programType) where.program = { type: query.programType };
    if (query.category) where.category = query.category;
    if (query.q) {
      where.OR = [
        { title: { contains: query.q, mode: 'insensitive' } },
        { description: { contains: query.q, mode: 'insensitive' } },
      ];
    }

    if (!isAdminOrHr && !isMentor) {
      where.status = CourseStatus.PUBLISHED;
      where.OR = [
        { assignments: { some: { userId: query.userId } } },
        { isMandatory: false },
      ];
    } else if (query.status) {
      where.status = query.status;
    }

    const courses = await this.prisma.course.findMany({
      where,
      include: {
        program: true,
        modules: {
          where: { isArchived: false },
          orderBy: { orderIndex: 'asc' },
          include: {
            _count: { select: { lessons: true, quizzes: true } },
          },
        },
        assignments:
          isAdminOrHr || isMentor
            ? {
                select: {
                  id: true,
                  userId: true,
                  status: true,
                  progressPct: true,
                },
              }
            : { where: { userId: query.userId } },
        _count: { select: { assignments: true } },
      },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
    });

    return courses;
  }

  async getCourseDetail(courseId: string, userId: string, roles: RoleCode[]) {
    const isPrivileged =
      roles.includes(RoleCode.ADMIN) ||
      roles.includes(RoleCode.HR_ADMIN) ||
      roles.includes(RoleCode.MENTOR);

    const course = await this.prisma.course.findUnique({
      where: { id: courseId },
      include: {
        program: true,
        kpiTemplates: { orderBy: { sortOrder: 'asc' } },
        modules: {
          where: { isArchived: false },
          orderBy: { orderIndex: 'asc' },
          include: {
            lessons: {
              where: {
                isArchived: false,
                ...(isPrivileged ? {} : { isPublished: true }),
              },
              orderBy: { orderIndex: 'asc' },
              include: {
                mediaAsset: true,
                attachmentAsset: true,
                progresses: { where: { userId } },
              },
            },
            quizzes: {
              where: isPrivileged ? {} : { isPublished: true },
              include: {
                _count: { select: { questions: true } },
                attempts: {
                  where: { userId },
                  orderBy: { attemptNumber: 'desc' },
                },
              },
            },
            assignments: {
              include: {
                submissions: {
                  where: { userId },
                  orderBy: { attemptNumber: 'desc' },
                  include: { review: true, mediaAsset: true },
                },
              },
            },
          },
        },
        assignments: isPrivileged
          ? {
              include: {
                user: {
                  select: {
                    id: true,
                    fullName: true,
                    email: true,
                    profile: { include: { department: true } },
                  },
                },
              },
            }
          : { where: { userId } },
      },
    });

    if (!course) {
      throw new NotFoundException('Không tìm thấy khóa học');
    }

    if (!isPrivileged) {
      if (course.status !== CourseStatus.PUBLISHED) {
        throw new ForbiddenException('Khóa học chưa được xuất bản');
      }
      const assigned = course.assignments.some((a) => a.userId === userId);
      if (course.isMandatory && !assigned) {
        throw new ForbiddenException(
          'Bạn chưa được giao khóa học bắt buộc này',
        );
      }
      return course;
    }

    // Staff (curriculum editors) also get each quiz's questions with options and the
    // correct answers. Learners never receive these here: isCorrect must not leak.
    const quizIds = course.modules.flatMap((m) => m.quizzes.map((q) => q.id));
    const questions = quizIds.length
      ? await this.prisma.question.findMany({
          where: { quizId: { in: quizIds } },
          orderBy: { orderIndex: 'asc' },
          include: {
            options: { orderBy: { orderIndex: 'asc' } },
            _count: { select: { answers: true } },
          },
        })
      : [];
    const assignmentIds = course.modules.flatMap((m) =>
      m.assignments.map((a) => a.id),
    );
    const assignmentCounts = assignmentIds.length
      ? await this.prisma.assignment.findMany({
          where: { id: { in: assignmentIds } },
          select: { id: true, _count: { select: { submissions: true } } },
        })
      : [];
    const submissionCount = new Map(
      assignmentCounts.map((a) => [a.id, a._count.submissions]),
    );

    return {
      ...course,
      modules: course.modules.map((m) => ({
        ...m,
        assignments: m.assignments.map((a) => ({
          ...a,
          submissionCount: submissionCount.get(a.id) ?? 0,
        })),
        quizzes: m.quizzes.map((q) => ({
          ...q,
          questions: questions.filter((qu) => qu.quizId === q.id),
        })),
      })),
    };
  }

  async createCourse(
    dto: {
      programId: string;
      title: string;
      description?: string;
      objectives?: string;
      targetAudience?: string;
      category?: string;
      estimatedMinutes?: number;
      isMandatory?: boolean;
      status?: CourseStatus;
    },
    actorId: string,
  ) {
    const program = await this.prisma.learningProgram.findUnique({
      where: { id: dto.programId },
    });
    if (!program) throw new NotFoundException('Không tìm thấy chương trình');

    const course = await this.prisma.course.create({
      data: {
        programId: dto.programId,
        title: dto.title.trim(),
        slug: makeSlug(dto.title),
        description: dto.description ?? null,
        objectives: dto.objectives ?? null,
        targetAudience: dto.targetAudience ?? null,
        category: dto.category ?? null,
        estimatedMinutes: dto.estimatedMinutes ?? 60,
        isMandatory: dto.isMandatory ?? true,
        status: dto.status ?? CourseStatus.DRAFT,
      },
    });

    await this.auditService.log({
      actorId,
      action: 'COURSE_CREATED',
      entityType: 'Course',
      entityId: course.id,
      metadata: { title: course.title },
    });

    return course;
  }

  async updateCourse(id: string, dto: UpdateCourseDto, actorId: string) {
    const existing = await this.prisma.course.findUnique({
      where: { id },
      include: { _count: { select: { assignments: true } } },
    });
    if (!existing) throw new NotFoundException('Không tìm thấy khóa học');

    // Preserve history via version increment when editing a course that already has learners
    const bumpVersion = existing._count.assignments > 0 ? 1 : 0;

    const updated = await this.prisma.course.update({
      where: { id },
      data: {
        ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description }
          : {}),
        ...(dto.objectives !== undefined ? { objectives: dto.objectives } : {}),
        ...(dto.targetAudience !== undefined
          ? { targetAudience: dto.targetAudience }
          : {}),
        ...(dto.category !== undefined ? { category: dto.category } : {}),
        ...(dto.estimatedMinutes !== undefined
          ? { estimatedMinutes: dto.estimatedMinutes }
          : {}),
        ...(dto.isMandatory !== undefined
          ? { isMandatory: dto.isMandatory }
          : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        version: existing.version + bumpVersion,
      },
    });

    await this.auditService.log({
      actorId,
      action: 'COURSE_UPDATED',
      entityType: 'Course',
      entityId: id,
      metadata: { status: updated.status, version: updated.version },
    });

    return updated;
  }

  async getArchivedContent(courseId: string) {
    const course = await this.prisma.course.findUnique({
      where: { id: courseId },
      select: { id: true },
    });
    if (!course) throw new NotFoundException('Không tìm thấy khóa học');
    const [modules, lessons] = await Promise.all([
      this.prisma.module.findMany({
        where: { courseId, isArchived: true },
        select: { id: true, title: true, updatedAt: true },
        orderBy: { updatedAt: 'desc' },
      }),
      // lessons archived on their own, inside modules that are still active
      this.prisma.lesson.findMany({
        where: {
          isArchived: true,
          module: { courseId, isArchived: false },
        },
        select: {
          id: true,
          title: true,
          type: true,
          updatedAt: true,
          module: { select: { id: true, title: true } },
        },
        orderBy: { updatedAt: 'desc' },
      }),
    ]);
    return { modules, lessons };
  }

  async archiveCourse(id: string, actorId: string) {
    // Rule 10.14: Archive instead of hard deleting courses with learner history
    const existing = await this.prisma.course.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Không tìm thấy khóa học');

    const updated = await this.prisma.course.update({
      where: { id },
      data: { status: CourseStatus.ARCHIVED },
    });
    await this.auditService.log({
      actorId,
      action: 'COURSE_ARCHIVED',
      entityType: 'Course',
      entityId: id,
    });
    return updated;
  }

  async assignCourse(
    courseId: string,
    dto: {
      userIds?: string[];
      departmentIds?: string[];
      jobTitle?: string;
      assignmentType?: AssignmentType;
      startDate?: string;
      deadline?: string;
    },
    actorId: string,
  ) {
    const course = await this.prisma.course.findUnique({
      where: { id: courseId },
    });
    if (!course) throw new NotFoundException('Không tìm thấy khóa học');

    const targetUserIds = new Set<string>(dto.userIds || []);
    // Checked first: the loop below saves one at a time and would stop halfway
    const known = await this.prisma.user.count({
      where: { id: { in: [...targetUserIds] } },
    });
    if (known !== targetUserIds.size) {
      throw new NotFoundException(
        'Không tìm thấy nhân viên được chọn, hãy tải lại trang rồi thử lại',
      );
    }
    if (dto.departmentIds && dto.departmentIds.length > 0) {
      const profiles = await this.prisma.employeeProfile.findMany({
        where: {
          departmentId: { in: dto.departmentIds },
          user: { isActive: true },
        },
        select: { userId: true },
      });
      profiles.forEach((p) => targetUserIds.add(p.userId));
    }
    if (dto.jobTitle) {
      const profiles = await this.prisma.employeeProfile.findMany({
        where: {
          jobTitle: { contains: dto.jobTitle, mode: 'insensitive' },
          user: { isActive: true },
        },
        select: { userId: true },
      });
      profiles.forEach((p) => targetUserIds.add(p.userId));
    }

    if (targetUserIds.size === 0) {
      throw new BadRequestException(
        'Không có nhân viên hợp lệ để giao khóa học',
      );
    }

    const startDate = dto.startDate ? new Date(dto.startDate) : new Date();
    const deadline = dto.deadline ? new Date(dto.deadline) : null;
    const assignmentType = dto.assignmentType ?? AssignmentType.MANDATORY;

    const results = [];
    const notifyUserIds: string[] = [];

    for (const userId of targetUserIds) {
      const existing = await this.prisma.courseAssignment.findUnique({
        where: { courseId_userId: { courseId, userId } },
      });
      const rec = await this.prisma.courseAssignment.upsert({
        where: { courseId_userId: { courseId, userId } },
        update: {
          assignmentType,
          startDate,
          deadline,
          assignedById: actorId,
        },
        create: {
          courseId,
          userId,
          assignedById: actorId,
          assignmentType,
          startDate,
          deadline,
        },
      });
      results.push(rec);
      if (!existing) notifyUserIds.push(userId);
    }
    // Lessons studied before the course was assigned count straight away
    await this.progressService.recalculateCourse(courseId, notifyUserIds);

    await this.notificationsService.createMany(
      notifyUserIds.map((userId) => ({
        userId,
        type: NotificationType.COURSE_ASSIGNED,
        title: 'Khóa học mới được giao',
        message: `Bạn được giao khóa học "${course.title}"${
          deadline
            ? ` (Hạn hoàn thành: ${deadline.toLocaleDateString('vi-VN')})`
            : ''
        }.`,
        linkUrl: `/courses/${course.id}`,
      })),
    );

    await this.auditService.log({
      actorId,
      action: 'COURSE_ASSIGNED',
      entityType: 'Course',
      entityId: courseId,
      metadata: { count: results.length, deadline },
    });

    return { assignedCount: results.length, assignments: results };
  }

  // ---- MODULES ----
  async createModule(
    courseId: string,
    dto: {
      title: string;
      description?: string;
      objectives?: string;
      isMandatory?: boolean;
      requireLessonsBeforeQuiz?: boolean;
      unlockNextOnPass?: boolean;
    },
    actorId: string,
  ) {
    const course = await this.prisma.course.findUnique({
      where: { id: courseId },
    });
    if (!course) throw new NotFoundException('Không tìm thấy khóa học');

    // After the last one, archived ones included, so a restored module keeps its place
    const last = await this.prisma.module.aggregate({
      where: { courseId },
      _max: { orderIndex: true },
    });

    const mod = await this.prisma.module.create({
      data: {
        courseId,
        title: dto.title.trim(),
        description: dto.description ?? null,
        objectives: dto.objectives ?? null,
        orderIndex: (last._max.orderIndex ?? 0) + 1,
        isMandatory: dto.isMandatory ?? true,
        requireLessonsBeforeQuiz: dto.requireLessonsBeforeQuiz ?? true,
        unlockNextOnPass: dto.unlockNextOnPass ?? false,
      },
    });

    this.progressService.recalculateCourseLater(courseId);

    await this.auditService.log({
      actorId,
      action: 'MODULE_CREATED',
      entityType: 'Module',
      entityId: mod.id,
      metadata: { courseId },
    });

    return mod;
  }

  async updateModule(moduleId: string, dto: UpdateModuleDto, actorId: string) {
    const mod = await this.prisma.module.findUnique({
      where: { id: moduleId },
    });
    if (!mod) throw new NotFoundException('Không tìm thấy module');

    const updated = await this.prisma.module.update({
      where: { id: moduleId },
      data: {
        ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description }
          : {}),
        ...(dto.objectives !== undefined ? { objectives: dto.objectives } : {}),
        ...(dto.orderIndex !== undefined ? { orderIndex: dto.orderIndex } : {}),
        ...(dto.isMandatory !== undefined
          ? { isMandatory: dto.isMandatory }
          : {}),
        ...(dto.requireLessonsBeforeQuiz !== undefined
          ? { requireLessonsBeforeQuiz: dto.requireLessonsBeforeQuiz }
          : {}),
        ...(dto.unlockNextOnPass !== undefined
          ? { unlockNextOnPass: dto.unlockNextOnPass }
          : {}),
        ...(dto.isArchived !== undefined ? { isArchived: dto.isArchived } : {}),
      },
    });
    if (dto.isMandatory !== undefined || dto.isArchived !== undefined) {
      this.progressService.recalculateCourseLater(mod.courseId);
    }
    await this.auditService.log({
      actorId,
      action:
        dto.isArchived === true && !mod.isArchived
          ? 'MODULE_ARCHIVED'
          : 'MODULE_UPDATED',
      entityType: 'Module',
      entityId: moduleId,
      metadata: { courseId: mod.courseId, fields: Object.keys(dto) },
    });
    return updated;
  }

  async reorderModules(
    courseId: string,
    orderedIds: string[],
    actorId?: string,
  ) {
    const ops = orderedIds.map((id, idx) =>
      this.prisma.module.updateMany({
        where: { id, courseId },
        data: { orderIndex: idx + 1 },
      }),
    );
    await this.prisma.$transaction(ops);
    await this.auditService.log({
      actorId,
      action: 'MODULES_REORDERED',
      entityType: 'Course',
      entityId: courseId,
      metadata: { orderedIds },
    });
    return { success: true };
  }

  // ---- LESSONS ----
  async createLesson(
    moduleId: string,
    dto: {
      title: string;
      description?: string;
      type: LessonType;
      mediaAssetId?: string;
      attachmentAssetId?: string;
      externalVideoUrl?: string;
      estimatedMinutes?: number;
      isMandatory?: boolean;
      isPublished?: boolean;
      allowDownload?: boolean;
    },
    actorId: string,
  ) {
    const mod = await this.prisma.module.findUnique({
      where: { id: moduleId },
    });
    if (!mod) throw new NotFoundException('Không tìm thấy module');

    const last = await this.prisma.lesson.aggregate({
      where: { moduleId },
      _max: { orderIndex: true },
    });

    const lesson = await this.prisma.lesson.create({
      data: {
        moduleId,
        title: dto.title.trim(),
        description: dto.description ?? null,
        type: dto.type,
        mediaAssetId: dto.mediaAssetId || null,
        attachmentAssetId: dto.attachmentAssetId || null,
        externalVideoUrl: dto.externalVideoUrl ?? null,
        estimatedMinutes: dto.estimatedMinutes ?? 15,
        orderIndex: (last._max.orderIndex ?? 0) + 1,
        isMandatory: dto.isMandatory ?? true,
        isPublished: dto.isPublished ?? true,
        allowDownload: dto.allowDownload ?? false,
      },
      include: { mediaAsset: true, attachmentAsset: true },
    });

    this.progressService.recalculateCourseLater(mod.courseId);

    await this.auditService.log({
      actorId,
      action: 'LESSON_CREATED',
      entityType: 'Lesson',
      entityId: lesson.id,
      metadata: { moduleId, type: dto.type },
    });

    return lesson;
  }

  async updateLesson(lessonId: string, dto: UpdateLessonDto, actorId: string) {
    const lesson = await this.prisma.lesson.findUnique({
      where: { id: lessonId },
      include: { module: { select: { courseId: true } } },
    });
    if (!lesson) throw new NotFoundException('Không tìm thấy bài học');

    const updated = await this.prisma.lesson.update({
      where: { id: lessonId },
      data: {
        ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description }
          : {}),
        ...(dto.type !== undefined ? { type: dto.type } : {}),
        ...(dto.mediaAssetId !== undefined
          ? { mediaAssetId: dto.mediaAssetId || null }
          : {}),
        ...(dto.attachmentAssetId !== undefined
          ? { attachmentAssetId: dto.attachmentAssetId || null }
          : {}),
        ...(dto.externalVideoUrl !== undefined
          ? { externalVideoUrl: dto.externalVideoUrl }
          : {}),
        ...(dto.estimatedMinutes !== undefined
          ? { estimatedMinutes: dto.estimatedMinutes }
          : {}),
        ...(dto.orderIndex !== undefined ? { orderIndex: dto.orderIndex } : {}),
        ...(dto.isMandatory !== undefined
          ? { isMandatory: dto.isMandatory }
          : {}),
        ...(dto.isPublished !== undefined
          ? { isPublished: dto.isPublished }
          : {}),
        ...(dto.allowDownload !== undefined
          ? { allowDownload: dto.allowDownload }
          : {}),
        ...(dto.isArchived !== undefined ? { isArchived: dto.isArchived } : {}),
      },
      include: { mediaAsset: true, attachmentAsset: true },
    });

    if (
      dto.isMandatory !== undefined ||
      dto.isPublished !== undefined ||
      dto.isArchived !== undefined
    ) {
      this.progressService.recalculateCourseLater(lesson.module.courseId);
    }

    await this.auditService.log({
      actorId,
      action:
        dto.isArchived === true && !lesson.isArchived
          ? 'LESSON_ARCHIVED'
          : 'LESSON_UPDATED',
      entityType: 'Lesson',
      entityId: lessonId,
      metadata: { moduleId: lesson.moduleId, fields: Object.keys(dto) },
    });

    return updated;
  }

  async reorderLessons(
    moduleId: string,
    orderedIds: string[],
    actorId?: string,
  ) {
    const ops = orderedIds.map((id, idx) =>
      this.prisma.lesson.updateMany({
        where: { id, moduleId },
        data: { orderIndex: idx + 1 },
      }),
    );
    await this.prisma.$transaction(ops);
    await this.auditService.log({
      actorId,
      action: 'LESSONS_REORDERED',
      entityType: 'Module',
      entityId: moduleId,
      metadata: { orderedIds },
    });
    return { success: true };
  }
}
