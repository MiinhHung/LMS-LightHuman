import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { NotificationType, RoleCode, SubmissionStatus } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../../prisma/prisma.service';
import { ProgressService } from '../progress/progress.service';
import {
  normalizeFileTypes,
  parseDueDate,
  practiceAccessProblem,
  scoreProblem,
} from './assignments.rules';
import {
  CreateAssignmentDto,
  EvaluateKpiDto,
  ReviewSubmissionDto,
  SubmitAssignmentDto,
  UpdateAssignmentDto,
  UpdateKpiTemplateDto,
} from './dto/assignments.dto';

@Injectable()
export class AssignmentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly progressService: ProgressService,
    private readonly notificationsService: NotificationsService,
    private readonly auditService: AuditService,
  ) {}

  // ---- Practice assignment authoring (admin / HR) ----
  private dueDateOrThrow(value: string | null | undefined): Date | null {
    const parsed = parseDueDate(value);
    if (parsed === 'invalid') {
      throw new BadRequestException('Hạn nộp không đúng định dạng ngày');
    }
    return parsed;
  }

  async createAssignment(
    moduleId: string,
    dto: CreateAssignmentDto,
    actorId: string,
  ) {
    const mod = await this.prisma.module.findUnique({
      where: { id: moduleId },
    });
    if (!mod) throw new NotFoundException('Không tìm thấy module');

    const assignment = await this.prisma.assignment.create({
      data: {
        moduleId,
        title: dto.title.trim(),
        instructions: dto.instructions.trim(),
        evaluationCriteria: dto.evaluationCriteria?.trim() || null,
        dueDate: this.dueDateOrThrow(dto.dueDate),
        maxScore: dto.maxScore ?? 100,
        isMandatory: dto.isMandatory ?? false,
        allowedFileTypes: normalizeFileTypes(dto.allowedFileTypes),
      },
    });

    this.progressService.recalculateCourseLater(mod.courseId);

    await this.auditService.log({
      actorId,
      action: 'ASSIGNMENT_CREATED',
      entityType: 'Assignment',
      entityId: assignment.id,
      metadata: { moduleId, title: assignment.title },
    });
    return assignment;
  }

  async updateAssignment(
    id: string,
    dto: UpdateAssignmentDto,
    actorId: string,
  ) {
    const existing = await this.prisma.assignment.findUnique({
      where: { id },
      include: { module: { select: { courseId: true } } },
    });
    if (!existing) throw new NotFoundException('Không tìm thấy bài thực hành');

    const updated = await this.prisma.assignment.update({
      where: { id },
      data: {
        ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
        ...(dto.instructions !== undefined
          ? { instructions: dto.instructions.trim() }
          : {}),
        ...(dto.evaluationCriteria !== undefined
          ? { evaluationCriteria: dto.evaluationCriteria?.trim() || null }
          : {}),
        ...(dto.dueDate !== undefined
          ? { dueDate: this.dueDateOrThrow(dto.dueDate) }
          : {}),
        ...(dto.maxScore !== undefined ? { maxScore: dto.maxScore } : {}),
        ...(dto.isMandatory !== undefined
          ? { isMandatory: dto.isMandatory }
          : {}),
        ...(dto.allowedFileTypes !== undefined
          ? { allowedFileTypes: normalizeFileTypes(dto.allowedFileTypes) }
          : {}),
      },
    });

    this.progressService.recalculateCourseLater(existing.module.courseId);

    await this.auditService.log({
      actorId,
      action: 'ASSIGNMENT_UPDATED',
      entityType: 'Assignment',
      entityId: id,
      metadata: { moduleId: existing.moduleId, fields: Object.keys(dto) },
    });
    return updated;
  }

  async deleteAssignment(id: string, actorId: string) {
    const existing = await this.prisma.assignment.findUnique({
      where: { id },
      include: {
        module: { select: { courseId: true } },
        _count: { select: { submissions: true } },
      },
    });
    if (!existing) throw new NotFoundException('Không tìm thấy bài thực hành');
    if (existing._count.submissions > 0) {
      throw new ConflictException(
        'Bài thực hành đã có học viên nộp bài nên không thể xóa. Bạn có thể sửa nội dung hoặc bỏ đánh dấu bắt buộc.',
      );
    }

    await this.prisma.assignment.delete({ where: { id } });
    this.progressService.recalculateCourseLater(existing.module.courseId);
    await this.auditService.log({
      actorId,
      action: 'ASSIGNMENT_DELETED',
      entityType: 'Assignment',
      entityId: id,
      metadata: { moduleId: existing.moduleId, title: existing.title },
    });
    return { success: true };
  }

  async listForLearner(userId: string) {
    return this.prisma.assignment.findMany({
      where: {
        module: { isArchived: false, course: { status: 'PUBLISHED' } },
        // Assigned courses, plus optional ones the learner has handed something in for
        OR: [
          { module: { course: { assignments: { some: { userId } } } } },
          {
            module: { course: { isMandatory: false } },
            submissions: { some: { userId } },
          },
        ],
      },
      include: {
        module: { include: { course: { select: { id: true, title: true } } } },
        submissions: {
          where: { userId },
          orderBy: { attemptNumber: 'desc' },
          include: { review: true, mediaAsset: true },
        },
      },
    });
  }

  async listSubmissionsForReview(
    requesterId: string,
    roles: RoleCode[],
    status?: SubmissionStatus,
  ) {
    const isAdminOrHr =
      roles.includes(RoleCode.ADMIN) || roles.includes(RoleCode.HR_ADMIN);

    return this.prisma.assignmentSubmission.findMany({
      where: {
        ...(status ? { status } : {}),
        ...(isAdminOrHr
          ? {}
          : {
              user: {
                profile: { managerId: requesterId },
              },
            }),
      },
      include: {
        user: { select: { id: true, fullName: true, email: true } },
        mediaAsset: true,
        review: {
          include: { reviewer: { select: { id: true, fullName: true } } },
        },
        assignment: {
          include: {
            module: {
              include: { course: { select: { id: true, title: true } } },
            },
          },
        },
      },
      orderBy: { submittedAt: 'desc' },
    });
  }

  async submit(assignmentId: string, userId: string, dto: SubmitAssignmentDto) {
    const assignment = await this.prisma.assignment.findUnique({
      where: { id: assignmentId },
      include: {
        module: {
          select: {
            courseId: true,
            isArchived: true,
            course: { select: { status: true, isMandatory: true } },
          },
        },
      },
    });
    if (!assignment) throw new NotFoundException('Không tìm thấy bài tập');

    const enrolled = await this.prisma.courseAssignment.findUnique({
      where: {
        courseId_userId: { courseId: assignment.module.courseId, userId },
      },
    });
    const problem = practiceAccessProblem(assignment.module, Boolean(enrolled));
    if (problem) throw new ForbiddenException(problem);

    // The attached file must be one this learner uploaded; otherwise attaching another
    // user's asset id would make getSignedUrl treat the learner as its owner.
    if (dto.mediaAssetId) {
      const asset = await this.prisma.mediaAsset.findUnique({
        where: { id: dto.mediaAssetId },
        select: { uploadedById: true },
      });
      if (!asset || asset.uploadedById !== userId) {
        throw new ForbiddenException(
          'Tệp đính kèm không hợp lệ. Hãy tải tệp lên lại.',
        );
      }
    }

    if (!dto.notes?.trim() && !dto.externalLink?.trim() && !dto.mediaAssetId) {
      throw new BadRequestException(
        'Bài nộp cần có ghi chú, đường dẫn hoặc tệp đính kèm',
      );
    }

    const count = await this.prisma.assignmentSubmission.count({
      where: { assignmentId, userId },
    });

    const submission = await this.prisma.assignmentSubmission.create({
      data: {
        assignmentId,
        userId,
        attemptNumber: count + 1,
        notes: dto.notes ?? null,
        externalLink: dto.externalLink ?? null,
        mediaAssetId: dto.mediaAssetId || null,
        status: SubmissionStatus.SUBMITTED,
      },
      include: { mediaAsset: true },
    });
    await this.auditService.log({
      actorId: userId,
      action: 'ASSIGNMENT_SUBMITTED',
      entityType: 'AssignmentSubmission',
      entityId: submission.id,
      metadata: { assignmentId, attemptNumber: submission.attemptNumber },
    });
    return submission;
  }

  async review(
    submissionId: string,
    reviewerId: string,
    roles: RoleCode[],
    dto: ReviewSubmissionDto,
  ) {
    const sub = await this.prisma.assignmentSubmission.findUnique({
      where: { id: submissionId },
      include: {
        user: { include: { profile: true } },
        assignment: { include: { module: true } },
      },
    });
    if (!sub) throw new NotFoundException('Không tìm thấy bài nộp');

    const isAdminOrHr =
      roles.includes(RoleCode.ADMIN) || roles.includes(RoleCode.HR_ADMIN);
    if (!isAdminOrHr && sub.user.profile?.managerId !== reviewerId) {
      throw new ForbiddenException('Bạn không phụ trách học viên này');
    }
    const problem = scoreProblem(dto.score, sub.assignment.maxScore);
    if (problem) throw new BadRequestException(problem);

    const decisionEnum =
      dto.decision === 'PASSED'
        ? SubmissionStatus.PASSED
        : SubmissionStatus.NEEDS_REVISION;

    await this.prisma.$transaction(async (tx) => {
      await tx.assignmentSubmission.update({
        where: { id: submissionId },
        data: { status: decisionEnum },
      });

      await tx.mentorReview.upsert({
        where: { submissionId },
        update: {
          reviewerId,
          score: dto.score ?? null,
          comment: dto.comment ?? null,
          decision: decisionEnum,
          reviewedAt: new Date(),
        },
        create: {
          submissionId,
          reviewerId,
          score: dto.score ?? null,
          comment: dto.comment ?? null,
          decision: decisionEnum,
        },
      });
    });

    await this.progressService.recalculateCourseAssignment(
      sub.userId,
      sub.assignment.module.courseId,
    );

    await this.notificationsService.create({
      userId: sub.userId,
      type: NotificationType.ASSIGNMENT_REVIEWED,
      title: `Mentor đã chấm bài: ${sub.assignment.title}`,
      message:
        decisionEnum === SubmissionStatus.PASSED
          ? 'Bài thực hành của bạn đã ĐẠT.'
          : 'Bài thực hành cần chỉnh sửa theo nhận xét của Mentor.',
      linkUrl: '/assignments',
    });

    await this.auditService.log({
      actorId: reviewerId,
      action: 'ASSIGNMENT_REVIEWED',
      entityType: 'AssignmentSubmission',
      entityId: submissionId,
      metadata: { decision: decisionEnum, score: dto.score },
    });

    return { success: true };
  }

  // ---- KPI Templates & Evaluations (Section 5.7) ----
  async listKpiTemplates(courseId: string) {
    return this.prisma.kpiTemplate.findMany({
      where: { courseId },
      orderBy: { sortOrder: 'asc' },
    });
  }

  async updateKpiTemplate(
    id: string,
    dto: UpdateKpiTemplateDto,
    actorId: string,
  ) {
    await this.assertKpiTemplateExists(id);
    const template = await this.prisma.kpiTemplate.update({
      where: { id },
      data: {
        ...(dto.targetValue !== undefined
          ? { targetValue: dto.targetValue }
          : {}),
        ...(dto.description !== undefined
          ? { description: dto.description }
          : {}),
      },
    });
    await this.auditService.log({
      actorId,
      action: 'KPI_TEMPLATE_UPDATED',
      entityType: 'KpiTemplate',
      entityId: id,
      metadata: {
        courseId: template.courseId,
        metricName: template.metricName,
        targetValue: dto.targetValue,
        description: dto.description,
      },
    });
    return template;
  }

  private async assertKpiTemplateExists(id: string) {
    const template = await this.prisma.kpiTemplate.findUnique({
      where: { id },
    });
    if (!template) throw new NotFoundException('Không tìm thấy mẫu KPI');
  }

  /** Admin/HR see everyone; a mentor sees their mentees; a learner sees only themself. */
  async assertCanAccessLearner(
    requesterId: string,
    roles: RoleCode[],
    learnerId: string,
  ) {
    if (roles.includes(RoleCode.ADMIN) || roles.includes(RoleCode.HR_ADMIN))
      return;
    if (requesterId === learnerId) return;
    if (roles.includes(RoleCode.MENTOR)) {
      const profile = await this.prisma.employeeProfile.findUnique({
        where: { userId: learnerId },
        select: { managerId: true },
      });
      if (profile?.managerId === requesterId) return;
    }
    throw new ForbiddenException(
      'Bạn không có quyền xem hoặc đánh giá KPI của học viên này',
    );
  }

  async getLearnerKpis(courseId: string, userId: string) {
    const templates = await this.prisma.kpiTemplate.findMany({
      where: { courseId },
      orderBy: { sortOrder: 'asc' },
      include: {
        evaluations: { where: { userId } },
      },
    });
    return templates;
  }

  async upsertKpiEvaluation(
    templateId: string,
    userId: string,
    evaluatorId: string,
    dto: EvaluateKpiDto,
  ) {
    await this.assertKpiTemplateExists(templateId);
    const learner = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true },
    });
    if (!learner) throw new NotFoundException('Không tìm thấy học viên');

    const evaluation = await this.prisma.kpiEvaluation.upsert({
      where: { templateId_userId: { templateId, userId } },
      update: {
        evaluatorId,
        actualValue: dto.actualValue ?? null,
        isAchieved: dto.isAchieved ?? null,
        note: dto.note ?? null,
        evaluatedAt: new Date(),
      },
      create: {
        templateId,
        userId,
        evaluatorId,
        actualValue: dto.actualValue ?? null,
        isAchieved: dto.isAchieved ?? null,
        note: dto.note ?? null,
      },
    });
    await this.auditService.log({
      actorId: evaluatorId,
      action: 'KPI_EVALUATED',
      entityType: 'KpiEvaluation',
      entityId: evaluation.id,
      metadata: {
        learnerId: userId,
        templateId,
        actualValue: evaluation.actualValue,
        isAchieved: evaluation.isAchieved,
      },
    });
    return evaluation;
  }
}
