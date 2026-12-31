import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  AttendanceStatus,
  NotificationType,
  Prisma,
  RegistrationStatus,
  SessionFormat,
  TrainingSessionStatus,
} from '@prisma/client';
import * as XLSX from 'xlsx';
import { AuditService } from '../audit/audit.service';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../../prisma/prisma.service';
import { SettingsService } from '../settings/settings.service';
import {
  CreateTrainingSessionDto,
  UpdateTrainingSessionDto,
} from './dto/training-sessions.dto';
import {
  classDateProblem,
  classExportRows,
  classHoursProblem,
  classSignupProblem,
  isSessionFull,
  waitlistPromotion,
} from './training-sessions.rules';

// en-CA writes yyyy-mm-dd; main.ts keeps the process on Vietnam time
const localDay = (date: Date) => date.toLocaleDateString('en-CA');

@Injectable()
export class TrainingSessionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settingsService: SettingsService,
    private readonly notificationsService: NotificationsService,
    private readonly auditService: AuditService,
  ) {}

  async list(query: {
    from?: string;
    to?: string;
    topic?: string;
    format?: SessionFormat;
    trainerId?: string;
    status?: TrainingSessionStatus;
    includeDraft?: boolean;
  }) {
    const where: Prisma.TrainingSessionWhereInput = {};
    if (query.from || query.to) {
      where.sessionDate = {
        ...(query.from ? { gte: new Date(query.from) } : {}),
        ...(query.to ? { lte: new Date(query.to) } : {}),
      };
    }
    if (query.topic) {
      where.topic = { contains: query.topic, mode: 'insensitive' };
    }
    if (query.format) where.format = query.format;
    if (query.trainerId) where.trainerId = query.trainerId;
    // Asking for a status must not bring drafts back for someone who may not see them
    if (!query.includeDraft) {
      where.status = query.status
        ? { equals: query.status, not: TrainingSessionStatus.DRAFT }
        : { not: TrainingSessionStatus.DRAFT };
    } else if (query.status) {
      where.status = query.status;
    }

    const sessions = await this.prisma.trainingSession.findMany({
      where,
      include: {
        trainer: { select: { id: true, fullName: true, email: true } },
        preMaterialAsset: true,
        postMaterialAsset: true,
        registrations: {
          where: {
            status: {
              in: [
                RegistrationStatus.CONFIRMED,
                RegistrationStatus.PENDING,
                RegistrationStatus.WAITLISTED,
              ],
            },
          },
          select: { id: true, userId: true, status: true },
        },
      },
      orderBy: [{ sessionDate: 'asc' }, { startTime: 'asc' }],
    });

    return sessions.map((s) => {
      const confirmedCount = s.registrations.filter(
        (r) => r.status === RegistrationStatus.CONFIRMED,
      ).length;
      return {
        ...s,
        confirmedCount,
        availableSeats: Math.max(0, s.capacity - confirmedCount),
      };
    });
  }

  async getDetail(id: string) {
    const session = await this.prisma.trainingSession.findUnique({
      where: { id },
      include: {
        trainer: { select: { id: true, fullName: true, email: true } },
        preMaterialAsset: true,
        postMaterialAsset: true,
        registrations: {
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
          orderBy: { registeredAt: 'asc' },
        },
        attendances: true,
      },
    });
    if (!session) throw new NotFoundException('Không tìm thấy lớp Training');
    return session;
  }

  private assertClassHours(startTime: string, endTime: string) {
    const problem = classHoursProblem(startTime, endTime);
    if (problem) throw new BadRequestException(problem);
  }

  /** `previous` is left out for a new class. */
  private assertClassDate(date: Date, opens: boolean, previous?: Date) {
    const problem = classDateProblem({
      day: localDay(date),
      today: localDay(new Date()),
      isNewDay: !previous || localDay(date) !== localDay(previous),
      opens,
    });
    if (problem) throw new BadRequestException(problem);
  }

  private async assertLinkedRecordsExist(dto: UpdateTrainingSessionDto) {
    if (
      dto.trainerId &&
      !(await this.prisma.user.findUnique({ where: { id: dto.trainerId } }))
    ) {
      throw new NotFoundException('Không tìm thấy giảng viên đã chọn');
    }
    for (const id of [dto.preMaterialAssetId, dto.postMaterialAssetId]) {
      if (id && !(await this.prisma.mediaAsset.findUnique({ where: { id } }))) {
        throw new NotFoundException('Không tìm thấy tài liệu của lớp');
      }
    }
  }

  async create(dto: CreateTrainingSessionDto, actorId: string) {
    this.assertClassHours(dto.startTime, dto.endTime);
    this.assertClassDate(
      new Date(dto.sessionDate),
      dto.status === TrainingSessionStatus.OPEN,
    );
    await this.assertLinkedRecordsExist(dto);
    const session = await this.prisma.trainingSession.create({
      data: {
        title: dto.title.trim(),
        topic: dto.topic.trim(),
        description: dto.description ?? null,
        objectives: dto.objectives ?? null,
        targetAudience: dto.targetAudience ?? null,
        trainerId: dto.trainerId || null,
        sessionDate: new Date(dto.sessionDate),
        startTime: dto.startTime,
        endTime: dto.endTime,
        format: dto.format ?? SessionFormat.OFFLINE,
        locationOrLink: dto.locationOrLink ?? null,
        capacity: dto.capacity ?? 30,
        requireApproval: dto.requireApproval ?? false,
        registrationDeadline: dto.registrationDeadline
          ? new Date(dto.registrationDeadline)
          : null,
        status: dto.status ?? TrainingSessionStatus.DRAFT,
        preMaterialAssetId: dto.preMaterialAssetId || null,
      },
    });

    if (session.status === TrainingSessionStatus.OPEN) {
      await this.broadcastNewSessionNotification(session);
    }

    await this.auditService.log({
      actorId,
      action: 'SESSION_CREATED',
      entityType: 'TrainingSession',
      entityId: session.id,
    });
    return session;
  }

  async update(id: string, dto: UpdateTrainingSessionDto, actorId: string) {
    const existing = await this.prisma.trainingSession.findUnique({
      where: { id },
      include: {
        registrations: {
          where: {
            status: {
              in: [RegistrationStatus.CONFIRMED, RegistrationStatus.PENDING],
            },
          },
        },
      },
    });
    if (!existing) throw new NotFoundException('Không tìm thấy lớp Training');

    if (dto.startTime !== undefined || dto.endTime !== undefined) {
      this.assertClassHours(
        dto.startTime ?? existing.startTime,
        dto.endTime ?? existing.endTime,
      );
    }
    this.assertClassDate(
      dto.sessionDate ? new Date(dto.sessionDate) : existing.sessionDate,
      dto.status === TrainingSessionStatus.OPEN &&
        existing.status !== TrainingSessionStatus.OPEN &&
        existing.status !== TrainingSessionStatus.FULL,
      existing.sessionDate,
    );
    await this.assertLinkedRecordsExist(dto);

    const scheduleChanged =
      (dto.sessionDate &&
        new Date(dto.sessionDate).toISOString() !==
          existing.sessionDate.toISOString()) ||
      (dto.startTime && dto.startTime !== existing.startTime) ||
      (dto.status && dto.status !== existing.status);

    const updated = await this.prisma.trainingSession.update({
      where: { id },
      data: {
        ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
        ...(dto.topic !== undefined ? { topic: dto.topic.trim() } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description }
          : {}),
        ...(dto.objectives !== undefined ? { objectives: dto.objectives } : {}),
        ...(dto.targetAudience !== undefined
          ? { targetAudience: dto.targetAudience }
          : {}),
        ...(dto.trainerId !== undefined
          ? { trainerId: dto.trainerId || null }
          : {}),
        ...(dto.sessionDate !== undefined
          ? { sessionDate: new Date(dto.sessionDate) }
          : {}),
        ...(dto.startTime !== undefined ? { startTime: dto.startTime } : {}),
        ...(dto.endTime !== undefined ? { endTime: dto.endTime } : {}),
        ...(dto.format !== undefined ? { format: dto.format } : {}),
        ...(dto.locationOrLink !== undefined
          ? { locationOrLink: dto.locationOrLink }
          : {}),
        ...(dto.capacity !== undefined ? { capacity: dto.capacity } : {}),
        ...(dto.requireApproval !== undefined
          ? { requireApproval: dto.requireApproval }
          : {}),
        ...(dto.registrationDeadline !== undefined
          ? {
              registrationDeadline: dto.registrationDeadline
                ? new Date(dto.registrationDeadline)
                : null,
            }
          : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        ...(dto.preMaterialAssetId !== undefined
          ? { preMaterialAssetId: dto.preMaterialAssetId || null }
          : {}),
        ...(dto.postMaterialAssetId !== undefined
          ? { postMaterialAssetId: dto.postMaterialAssetId || null }
          : {}),
        ...(dto.postVideoUrl !== undefined
          ? { postVideoUrl: dto.postVideoUrl }
          : {}),
      },
    });

    if (
      existing.status === TrainingSessionStatus.DRAFT &&
      updated.status === TrainingSessionStatus.OPEN
    ) {
      await this.broadcastNewSessionNotification(updated);
    } else if (scheduleChanged && existing.registrations.length > 0) {
      const isCancelled = updated.status === TrainingSessionStatus.CANCELLED;
      await this.notificationsService.createMany(
        existing.registrations.map((r) => ({
          userId: r.userId,
          type: isCancelled
            ? NotificationType.SESSION_CANCELLED
            : NotificationType.SESSION_UPDATED,
          title: isCancelled
            ? `Lớp Training đã bị hủy: ${updated.title}`
            : `Cập nhật lịch lớp Training: ${updated.title}`,
          message: isCancelled
            ? 'Lớp học bạn đã đăng ký vừa được hủy bởi quản trị viên.'
            : `Lịch mới: ${updated.sessionDate.toLocaleDateString('vi-VN')} (${updated.startTime} - ${updated.endTime}).`,
          linkUrl: `/training-sessions`,
        })),
      );
    }

    // Capacity or status changes can free or remove seats: promote waitlisted learners
    // and keep OPEN/FULL consistent with the confirmed count.
    if (dto.capacity !== undefined || dto.status !== undefined) {
      const promoted = await this.prisma.$transaction(async (tx) => {
        const locked = await this.lockSession(tx, id);
        return this.rebalanceSeats(tx, locked);
      });
      await this.notifyPromoted(
        updated.title,
        promoted,
        updated.requireApproval,
      );
    }

    await this.auditService.log({
      actorId,
      action: 'SESSION_UPDATED',
      entityType: 'TrainingSession',
      entityId: id,
    });
    return this.prisma.trainingSession.findUnique({ where: { id } });
  }

  async cloneSession(id: string, actorId: string) {
    const src = await this.prisma.trainingSession.findUnique({ where: { id } });
    if (!src) throw new NotFoundException('Không tìm thấy lớp Training');

    const cloned = await this.prisma.trainingSession.create({
      data: {
        title: `${src.title} (Bản sao)`,
        topic: src.topic,
        description: src.description,
        objectives: src.objectives,
        targetAudience: src.targetAudience,
        trainerId: src.trainerId,
        sessionDate: src.sessionDate,
        startTime: src.startTime,
        endTime: src.endTime,
        format: src.format,
        locationOrLink: src.locationOrLink,
        capacity: src.capacity,
        requireApproval: src.requireApproval,
        status: TrainingSessionStatus.DRAFT,
        preMaterialAssetId: src.preMaterialAssetId,
      },
    });
    await this.auditService.log({
      actorId,
      action: 'SESSION_CLONED',
      entityType: 'TrainingSession',
      entityId: cloned.id,
      metadata: { sourceId: id },
    });
    return cloned;
  }

  /**
   * Row-locks the session for the rest of the transaction. Every code path that counts
   * seats or changes registration status for a session goes through this lock, so
   * concurrent registrations/cancellations on the same session are serialized and the
   * confirmed count can never exceed capacity.
   */
  private async lockSession(tx: Prisma.TransactionClient, sessionId: string) {
    await tx.$queryRaw`SELECT id FROM "TrainingSession" WHERE id = ${sessionId} FOR UPDATE`;
    const session = await tx.trainingSession.findUnique({
      where: { id: sessionId },
    });
    if (!session) throw new NotFoundException('Không tìm thấy lớp Training');
    return session;
  }

  /**
   * Must be called while holding lockSession(). Promotes the earliest waitlisted learners
   * into free seats and keeps the OPEN/FULL status in step with the confirmed count.
   * Returns the user ids that were promoted so the caller can notify them.
   */
  private async rebalanceSeats(
    tx: Prisma.TransactionClient,
    session: {
      id: string;
      capacity: number;
      status: TrainingSessionStatus;
      requireApproval: boolean;
    },
  ): Promise<string[]> {
    const seatsAreLive =
      session.status === TrainingSessionStatus.OPEN ||
      session.status === TrainingSessionStatus.FULL;
    if (!seatsAreLive) return [];

    const countOf = (status: RegistrationStatus) =>
      tx.trainingRegistration.count({
        where: { sessionId: session.id, status },
      });
    const confirmed = await countOf(RegistrationStatus.CONFIRMED);
    const pending = await countOf(RegistrationStatus.PENDING);
    const plan = waitlistPromotion(
      { capacity: session.capacity, confirmed, pending },
      session.requireApproval,
    );

    const next = plan.count
      ? await tx.trainingRegistration.findMany({
          where: {
            sessionId: session.id,
            status: RegistrationStatus.WAITLISTED,
          },
          orderBy: { registeredAt: 'asc' },
          take: plan.count,
        })
      : [];
    if (next.length > 0) {
      await tx.trainingRegistration.updateMany({
        where: { id: { in: next.map((r) => r.id) } },
        data: { status: plan.status },
      });
    }

    const seated = confirmed + (plan.status === 'CONFIRMED' ? next.length : 0);
    const targetStatus = isSessionFull(seated, session.capacity)
      ? TrainingSessionStatus.FULL
      : TrainingSessionStatus.OPEN;
    if (targetStatus !== session.status) {
      await tx.trainingSession.update({
        where: { id: session.id },
        data: { status: targetStatus },
      });
    }
    return next.map((r) => r.userId);
  }

  private async notifyPromoted(
    sessionTitle: string,
    userIds: string[],
    needsApproval: boolean,
  ) {
    if (userIds.length === 0) return;
    await this.notificationsService.createMany(
      userIds.map((uid) => ({
        userId: uid,
        type: NotificationType.SESSION_REGISTERED,
        title: needsApproval
          ? `Đã có chỗ trống trong lớp: ${sessionTitle}`
          : `Bạn đã có chỗ trong lớp: ${sessionTitle}`,
        message: needsApproval
          ? 'Bạn đã được chuyển từ danh sách chờ sang chờ HR/Admin xác nhận.'
          : 'Bạn đã được chuyển từ danh sách chờ sang đã đăng ký.',
        linkUrl: '/training-sessions',
      })),
    );
  }

  async register(sessionId: string, userId: string) {
    const waitlistEnabled = await this.settingsService.getBoolean(
      'SESSION_WAITLIST_ENABLED',
      true,
    );

    const registration = await this.prisma.$transaction(async (tx) => {
      const session = await this.lockSession(tx, sessionId);

      if (
        session.status === TrainingSessionStatus.DRAFT ||
        session.status === TrainingSessionStatus.CANCELLED ||
        session.status === TrainingSessionStatus.COMPLETED
      ) {
        throw new BadRequestException('Lớp Training hiện không mở đăng ký');
      }

      // Nothing closes a class once its day is over, so the status alone is not enough
      const dayProblem = classSignupProblem(
        localDay(session.sessionDate),
        localDay(new Date()),
      );
      if (dayProblem) throw new BadRequestException(dayProblem);

      if (
        session.registrationDeadline &&
        session.registrationDeadline.getTime() < Date.now()
      ) {
        throw new BadRequestException('Đã hết hạn đăng ký lớp Training này');
      }

      const existing = await tx.trainingRegistration.findUnique({
        where: { sessionId_userId: { sessionId, userId } },
      });
      if (
        existing &&
        existing.status !== RegistrationStatus.CANCELLED &&
        existing.status !== RegistrationStatus.REJECTED
      ) {
        throw new ConflictException('Bạn đã đăng ký lớp Training này rồi');
      }

      const confirmedCount = await tx.trainingRegistration.count({
        where: { sessionId, status: RegistrationStatus.CONFIRMED },
      });

      let targetStatus: RegistrationStatus;
      if (isSessionFull(confirmedCount, session.capacity)) {
        if (!waitlistEnabled) {
          throw new ConflictException('Lớp Training đã đủ số lượng học viên');
        }
        targetStatus = RegistrationStatus.WAITLISTED;
      } else if (session.requireApproval) {
        targetStatus = RegistrationStatus.PENDING;
      } else {
        targetStatus = RegistrationStatus.CONFIRMED;
      }

      const reg = await tx.trainingRegistration.upsert({
        where: { sessionId_userId: { sessionId, userId } },
        update: {
          status: targetStatus,
          registeredAt: new Date(),
          cancelledAt: null,
          cancelReason: null,
          approvedById: null,
          approvedAt: null,
        },
        create: { sessionId, userId, status: targetStatus },
        include: { session: true },
      });

      if (
        targetStatus === RegistrationStatus.CONFIRMED &&
        isSessionFull(confirmedCount + 1, session.capacity)
      ) {
        await tx.trainingSession.update({
          where: { id: sessionId },
          data: { status: TrainingSessionStatus.FULL },
        });
      }

      return reg;
    });

    await this.auditService.log({
      actorId: userId,
      action: 'SESSION_REGISTERED',
      entityType: 'TrainingRegistration',
      entityId: registration.id,
      metadata: { sessionId, status: registration.status },
    });
    await this.notificationsService.create({
      userId,
      type: NotificationType.SESSION_REGISTERED,
      title: `Đăng ký lớp: ${registration.session.title}`,
      message:
        registration.status === RegistrationStatus.CONFIRMED
          ? 'Đăng ký của bạn đã được xác nhận.'
          : registration.status === RegistrationStatus.PENDING
            ? 'Đăng ký đang chờ HR/Admin xác nhận.'
            : 'Lớp đã đủ chỗ, bạn đã được xếp vào danh sách chờ.',
      linkUrl: '/training-sessions',
    });

    return registration;
  }

  async cancelRegistration(sessionId: string, userId: string, reason?: string) {
    const cancelHours = await this.settingsService.getNumber(
      'SESSION_CANCEL_HOURS_BEFORE',
      24,
    );

    const { updated, promoted, session } = await this.prisma.$transaction(
      async (tx) => {
        const session = await this.lockSession(tx, sessionId);
        const reg = await tx.trainingRegistration.findUnique({
          where: { sessionId_userId: { sessionId, userId } },
        });
        if (
          !reg ||
          reg.status === RegistrationStatus.CANCELLED ||
          reg.status === RegistrationStatus.REJECTED
        ) {
          throw new NotFoundException('Không tìm thấy lượt đăng ký hợp lệ');
        }

        const [hh, mm] = session.startTime.split(':').map(Number);
        const startDt = new Date(session.sessionDate);
        startDt.setHours(hh || 0, mm || 0, 0, 0);
        const diffHours = (startDt.getTime() - Date.now()) / (1000 * 60 * 60);
        // Waitlisted / pending learners hold no seat, so they may always withdraw.
        if (
          reg.status === RegistrationStatus.CONFIRMED &&
          diffHours < cancelHours
        ) {
          throw new BadRequestException(
            `Chỉ được phép hủy đăng ký trước giờ học tối thiểu ${cancelHours} giờ`,
          );
        }

        const cancelled = await tx.trainingRegistration.update({
          where: { id: reg.id },
          data: {
            status: RegistrationStatus.CANCELLED,
            cancelledAt: new Date(),
            cancelReason: reason ?? null,
          },
        });

        // A confirmed seat, or a place in the approval queue, is now free
        const promotedIds =
          reg.status !== RegistrationStatus.WAITLISTED
            ? await this.rebalanceSeats(tx, session)
            : [];

        return { updated: cancelled, promoted: promotedIds, session };
      },
    );

    await this.auditService.log({
      actorId: userId,
      action: 'SESSION_REGISTRATION_CANCELLED',
      entityType: 'TrainingRegistration',
      entityId: updated.id,
      metadata: { sessionId },
    });
    await this.notifyPromoted(session.title, promoted, session.requireApproval);
    return updated;
  }

  async reviewRegistration(
    registrationId: string,
    decision: 'CONFIRMED' | 'REJECTED',
    actorId: string,
  ) {
    if (decision !== 'CONFIRMED' && decision !== 'REJECTED') {
      throw new BadRequestException('Quyết định không hợp lệ');
    }

    const existingReg = await this.prisma.trainingRegistration.findUnique({
      where: { id: registrationId },
    });
    if (!existingReg) throw new NotFoundException('Không tìm thấy đăng ký');

    const { updated, promoted, session } = await this.prisma.$transaction(
      async (tx) => {
        const lockedSession = await this.lockSession(tx, existingReg.sessionId);
        const reg = await tx.trainingRegistration.findUnique({
          where: { id: registrationId },
        });
        if (!reg) throw new NotFoundException('Không tìm thấy đăng ký');
        if (
          reg.status === RegistrationStatus.CANCELLED ||
          reg.status === decision
        ) {
          throw new BadRequestException(
            'Đăng ký này không còn ở trạng thái chờ duyệt',
          );
        }

        if (decision === RegistrationStatus.CONFIRMED) {
          const confirmedCount = await tx.trainingRegistration.count({
            where: {
              sessionId: reg.sessionId,
              status: RegistrationStatus.CONFIRMED,
            },
          });
          if (isSessionFull(confirmedCount, lockedSession.capacity)) {
            throw new ConflictException(
              'Lớp đã đủ chỗ. Tăng sĩ số lớp hoặc từ chối một đăng ký khác trước khi duyệt.',
            );
          }
        }

        const result = await tx.trainingRegistration.update({
          where: { id: registrationId },
          data: {
            status: decision,
            approvedById: actorId,
            approvedAt: new Date(),
          },
        });

        // Rejecting a confirmed learner frees a seat; confirming may fill the last one.
        const promotedIds = await this.rebalanceSeats(tx, lockedSession);
        return {
          updated: result,
          promoted: promotedIds,
          session: lockedSession,
        };
      },
    );

    await this.notificationsService.create({
      userId: existingReg.userId,
      type: NotificationType.SESSION_REGISTERED,
      title: `Cập nhật đăng ký lớp: ${session.title}`,
      message:
        decision === 'CONFIRMED'
          ? 'Đăng ký tham gia lớp của bạn đã được duyệt.'
          : 'Rất tiếc, đăng ký tham gia lớp của bạn không được duyệt.',
      linkUrl: '/training-sessions',
    });
    await this.notifyPromoted(session.title, promoted, session.requireApproval);

    await this.auditService.log({
      actorId,
      action: 'SESSION_REGISTRATION_REVIEWED',
      entityType: 'TrainingRegistration',
      entityId: registrationId,
      metadata: { decision },
    });
    return updated;
  }

  async recordAttendance(
    sessionId: string,
    records: Array<{ userId: string; status: AttendanceStatus; note?: string }>,
    recorderId: string,
  ) {
    const session = await this.prisma.trainingSession.findUnique({
      where: { id: sessionId },
    });
    if (!session) throw new NotFoundException('Không tìm thấy lớp Training');

    const ops = records.map((r) =>
      this.prisma.attendance.upsert({
        where: { sessionId_userId: { sessionId, userId: r.userId } },
        update: {
          status: r.status,
          note: r.note ?? null,
          recordedById: recorderId,
          recordedAt: new Date(),
        },
        create: {
          sessionId,
          userId: r.userId,
          status: r.status,
          note: r.note ?? null,
          recordedById: recorderId,
        },
      }),
    );

    await this.prisma.$transaction(ops);
    await this.auditService.log({
      actorId: recorderId,
      action: 'SESSION_ATTENDANCE_RECORDED',
      entityType: 'TrainingSession',
      entityId: sessionId,
      metadata: { count: records.length },
    });
    return this.getDetail(sessionId);
  }

  async getMyRegistrations(userId: string) {
    return this.prisma.trainingRegistration.findMany({
      where: { userId },
      include: {
        session: {
          include: {
            trainer: { select: { id: true, fullName: true } },
            attendances: { where: { userId } },
          },
        },
      },
      orderBy: { session: { sessionDate: 'desc' } },
    });
  }

  async exportRegistrationsBuffer(sessionId: string) {
    const detail = await this.getDetail(sessionId);
    const rows = classExportRows(detail.registrations, detail.attendances);

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'DangKy');
    return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
  }

  private async broadcastNewSessionNotification(session: {
    id: string;
    title: string;
    sessionDate: Date;
  }) {
    const activeUsers = await this.prisma.user.findMany({
      where: { isActive: true },
      select: { id: true },
    });
    await this.notificationsService.createMany(
      activeUsers.map((u) => ({
        userId: u.id,
        type: NotificationType.SESSION_OPENED,
        title: `Lớp Training mới: ${session.title}`,
        message: `Ngày diễn ra: ${session.sessionDate.toLocaleDateString('vi-VN')}. Hãy xem chi tiết và đăng ký tham gia.`,
        linkUrl: '/training-sessions',
      })),
    );
  }
}
