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
import { isSessionFull } from './training-sessions.rules';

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
    if (query.status) {
      where.status = query.status;
    } else if (!query.includeDraft) {
      where.status = { not: TrainingSessionStatus.DRAFT };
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

  async create(dto: any, actorId: string) {
    const session = await this.prisma.trainingSession.create({
      data: {
        title: dto.title.trim(),
        topic: dto.topic.trim(),
        description: dto.description ?? null,
        objectives: dto.objectives ?? null,
        targetAudience: dto.targetAudience ?? null,
        trainerId: dto.trainerId ?? null,
        sessionDate: new Date(dto.sessionDate),
        startTime: dto.startTime,
        endTime: dto.endTime,
        format: dto.format ?? SessionFormat.OFFLINE,
        locationOrLink: dto.locationOrLink ?? null,
        capacity:
          Number.isInteger(Number(dto.capacity)) && Number(dto.capacity) > 0
            ? Number(dto.capacity)
            : 30,
        requireApproval: Boolean(dto.requireApproval),
        registrationDeadline: dto.registrationDeadline
          ? new Date(dto.registrationDeadline)
          : null,
        status: dto.status ?? TrainingSessionStatus.DRAFT,
        preMaterialAssetId: dto.preMaterialAssetId ?? null,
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

  async update(id: string, dto: any, actorId: string) {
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

    if (dto.capacity !== undefined) {
      const cap = Number(dto.capacity);
      if (!Number.isInteger(cap) || cap < 1) {
        throw new BadRequestException('Sĩ số lớp phải là số nguyên lớn hơn 0');
      }
    }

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
        ...(dto.trainerId !== undefined ? { trainerId: dto.trainerId } : {}),
        ...(dto.sessionDate !== undefined
          ? { sessionDate: new Date(dto.sessionDate) }
          : {}),
        ...(dto.startTime !== undefined ? { startTime: dto.startTime } : {}),
        ...(dto.endTime !== undefined ? { endTime: dto.endTime } : {}),
        ...(dto.format !== undefined ? { format: dto.format } : {}),
        ...(dto.locationOrLink !== undefined
          ? { locationOrLink: dto.locationOrLink }
          : {}),
        ...(dto.capacity !== undefined
          ? { capacity: Number(dto.capacity) }
          : {}),
        ...(dto.requireApproval !== undefined
          ? { requireApproval: Boolean(dto.requireApproval) }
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
          ? { preMaterialAssetId: dto.preMaterialAssetId }
          : {}),
        ...(dto.postMaterialAssetId !== undefined
          ? { postMaterialAssetId: dto.postMaterialAssetId }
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
      await this.notifyPromoted(updated.title, promoted);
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
    session: { id: string; capacity: number; status: TrainingSessionStatus },
  ): Promise<string[]> {
    const promoted: string[] = [];
    const seatsAreLive =
      session.status === TrainingSessionStatus.OPEN ||
      session.status === TrainingSessionStatus.FULL;
    if (!seatsAreLive) return promoted;

    let confirmed = await tx.trainingRegistration.count({
      where: { sessionId: session.id, status: RegistrationStatus.CONFIRMED },
    });

    while (confirmed < session.capacity) {
      const next = await tx.trainingRegistration.findFirst({
        where: { sessionId: session.id, status: RegistrationStatus.WAITLISTED },
        orderBy: { registeredAt: 'asc' },
      });
      if (!next) break;
      await tx.trainingRegistration.update({
        where: { id: next.id },
        data: { status: RegistrationStatus.CONFIRMED },
      });
      promoted.push(next.userId);
      confirmed++;
    }

    const targetStatus = isSessionFull(confirmed, session.capacity)
      ? TrainingSessionStatus.FULL
      : TrainingSessionStatus.OPEN;
    if (targetStatus !== session.status) {
      await tx.trainingSession.update({
        where: { id: session.id },
        data: { status: targetStatus },
      });
    }
    return promoted;
  }

  private async notifyPromoted(sessionTitle: string, userIds: string[]) {
    if (userIds.length === 0) return;
    await this.notificationsService.createMany(
      userIds.map((uid) => ({
        userId: uid,
        type: NotificationType.SESSION_REGISTERED,
        title: `Bạn đã có chỗ trong lớp: ${sessionTitle}`,
        message:
          'Một học viên vừa hủy đăng ký, bạn đã được chuyển từ danh sách chờ sang đã đăng ký.',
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

    const { updated, promoted, sessionTitle } = await this.prisma.$transaction(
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

        const promotedIds =
          reg.status === RegistrationStatus.CONFIRMED
            ? await this.rebalanceSeats(tx, session)
            : [];

        return {
          updated: cancelled,
          promoted: promotedIds,
          sessionTitle: session.title,
        };
      },
    );

    await this.notifyPromoted(sessionTitle, promoted);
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
    await this.notifyPromoted(session.title, promoted);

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
    const attendanceMap = new Map(detail.attendances.map((a) => [a.userId, a]));
    const rows = detail.registrations.map((r, idx) => ({
      STT: idx + 1,
      'Họ tên': r.user.fullName,
      Email: r.user.email,
      'Phòng ban': r.user.profile?.department?.name || '',
      'Trạng thái đăng ký': r.status,
      'Điểm danh': attendanceMap.get(r.userId)?.status || 'Chưa điểm danh',
      'Ghi chú': attendanceMap.get(r.userId)?.note || '',
    }));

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
