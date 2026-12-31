import {
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  AccountRequestStatus,
  NotificationType,
  Prisma,
  RoleCode,
} from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { RateStore, takeRateSlot } from '../../common/rate-limit';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { NotificationsService } from '../notifications/notifications.service';
import {
  birthDateProblem,
  SUBMIT_LIMIT,
  SUBMIT_WINDOW_MS,
  submissionAction,
} from './account-requests.rules';
import { CreateAccountRequestDto } from './dto/account-requests.dto';

const submissions: RateStore = new Map();

/** Same words whether or not the email was already known, so it cannot be probed. */
const RECEIVED = {
  message: 'Đã nhận yêu cầu đăng ký. Vui lòng chờ Admin duyệt.',
};

const ALREADY_REVIEWED = 'Yêu cầu này đã được xử lý';

@Injectable()
export class AccountRequestsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    private readonly notificationsService: NotificationsService,
  ) {}

  async submit(dto: CreateAccountRequestDto, ip: string) {
    const wait = takeRateSlot(
      submissions,
      ip,
      Date.now(),
      SUBMIT_LIMIT,
      SUBMIT_WINDOW_MS,
    );
    if (wait !== null) {
      throw new HttpException(
        'Bạn đã gửi quá nhiều yêu cầu. Vui lòng thử lại sau một giờ.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const today = new Date().toLocaleDateString('en-CA');
    const problem = birthDateProblem(dto.dateOfBirth, today);
    if (problem) throw new BadRequestException(problem);

    const email = dto.email.trim().toLowerCase();
    // Hashed before any lookup, so a known email does not answer noticeably faster
    const passwordHash = await bcrypt.hash(dto.password, 10);
    const [user, existing] = await Promise.all([
      this.prisma.user.findUnique({ where: { email }, select: { id: true } }),
      this.prisma.accountRequest.findUnique({
        where: { email },
        select: { status: true },
      }),
    ]);

    const action = submissionAction(!!user, existing?.status);
    if (action === 'ignore') return RECEIVED;

    const data = {
      fullName: dto.fullName.trim(),
      phone: dto.phone?.trim() || null,
      dateOfBirth: new Date(`${dto.dateOfBirth}T00:00:00Z`),
      gender: dto.gender,
      passwordHash,
    };

    let saved: { id: string };
    try {
      if (action === 'create') {
        saved = await this.prisma.accountRequest.create({
          data: { email, ...data },
          select: { id: true },
        });
      } else {
        // Reopens the request only as it was read: of two submissions at the same moment the
        // first stands, so nobody can swap their own password in behind it
        const reopened = await this.prisma.accountRequest.updateMany({
          where: { email, status: existing!.status },
          data: {
            ...data,
            status: AccountRequestStatus.PENDING,
            reviewedById: null,
            reviewedAt: null,
          },
        });
        if (reopened.count === 0) return RECEIVED;
        saved = await this.prisma.accountRequest.findUniqueOrThrow({
          where: { email },
          select: { id: true },
        });
      }
    } catch (error) {
      // Two submissions for one email at the same moment: the first one stands
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        return RECEIVED;
      }
      throw error;
    }

    await this.auditService.log({
      action: 'ACCOUNT_REQUEST_CREATED',
      entityType: 'AccountRequest',
      entityId: saved.id,
      metadata: { email },
      ipAddress: ip,
    });
    await this.notifyReviewers(data.fullName);

    return RECEIVED;
  }

  /** Never selects the password hash. */
  findPending() {
    return this.prisma.accountRequest.findMany({
      where: { status: AccountRequestStatus.PENDING },
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        email: true,
        fullName: true,
        phone: true,
        dateOfBirth: true,
        gender: true,
        createdAt: true,
      },
    });
  }

  async approve(id: string, actorId: string) {
    const created = await this.prisma.$transaction(
      async (tx) => {
        const request = await tx.accountRequest.findUnique({ where: { id } });
        if (!request) throw new NotFoundException('Không tìm thấy yêu cầu');

        // Claimed first, so two reviewers cannot both create the account
        const claimed = await tx.accountRequest.updateMany({
          where: { id, status: AccountRequestStatus.PENDING },
          data: {
            status: AccountRequestStatus.APPROVED,
            reviewedById: actorId,
            reviewedAt: new Date(),
            passwordHash: null,
          },
        });
        if (claimed.count === 0 || !request.passwordHash) {
          throw new ConflictException(ALREADY_REVIEWED);
        }

        const taken = await tx.user.findUnique({
          where: { email: request.email },
          select: { id: true },
        });
        if (taken) {
          throw new ConflictException(
            'Email này đã có tài khoản. Hãy từ chối yêu cầu.',
          );
        }

        const learner = await tx.role.findUniqueOrThrow({
          where: { code: RoleCode.LEARNER },
        });
        return tx.user.create({
          data: {
            email: request.email,
            passwordHash: request.passwordHash,
            fullName: request.fullName,
            roles: { create: { roleId: learner.id } },
            profile: { create: { phone: request.phone } },
          },
          select: { id: true, email: true },
        });
      },
      // Several round trips to a remote database can outlast the 5 s default
      { timeout: 15000 },
    );

    await this.auditService.log({
      actorId,
      action: 'ACCOUNT_REQUEST_APPROVED',
      entityType: 'AccountRequest',
      entityId: id,
      metadata: { email: created.email, userId: created.id },
    });

    return { message: 'Đã duyệt và tạo tài khoản', userId: created.id };
  }

  async reject(id: string, actorId: string) {
    const rejected = await this.prisma.accountRequest.updateMany({
      where: { id, status: AccountRequestStatus.PENDING },
      data: {
        status: AccountRequestStatus.REJECTED,
        reviewedById: actorId,
        reviewedAt: new Date(),
        passwordHash: null,
      },
    });
    if (rejected.count === 0) throw new ConflictException(ALREADY_REVIEWED);

    await this.auditService.log({
      actorId,
      action: 'ACCOUNT_REQUEST_REJECTED',
      entityType: 'AccountRequest',
      entityId: id,
    });

    return { message: 'Đã từ chối yêu cầu' };
  }

  /** A failed notification must not lose the request that was just saved. */
  private async notifyReviewers(fullName: string) {
    try {
      const reviewers = await this.prisma.user.findMany({
        where: {
          isActive: true,
          roles: {
            some: {
              role: { code: { in: [RoleCode.ADMIN, RoleCode.HR_ADMIN] } },
            },
          },
        },
        select: { id: true },
      });
      await this.notificationsService.createMany(
        reviewers.map((reviewer) => ({
          userId: reviewer.id,
          type: NotificationType.SYSTEM,
          title: 'Có tài khoản chờ duyệt',
          message: `${fullName} vừa đăng ký tài khoản.`,
          linkUrl: '/admin/users?tab=requests',
        })),
      );
    } catch {
      // The request still shows in the list and on the overview
    }
  }
}
