import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JsonWebTokenError, JwtService } from '@nestjs/jwt';
import { RoleCode } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'crypto';
import { Request } from 'express';
import { AuditService } from '../audit/audit.service';
import {
  getJwtAccessSecret,
  getJwtRefreshSecret,
} from '../../common/config/secrets';
import { RateStore, takeRateSlot } from '../../common/rate-limit';
import { PrismaService } from '../../prisma/prisma.service';
import {
  LOGIN_WINDOW_MS,
  LoginStore,
  loginWait,
  MAX_FAILURES_PER_ACCOUNT,
  releaseLoginAttempt,
  takeLoginAttempt,
} from './auth.rules';
import { ChangePasswordDto, LoginDto } from './dto/auth.dto';

// In-memory stores (replace with Redis in production)
const loginAttempts: LoginStore = new Map();
const passwordChecks: RateStore = new Map(); // userId -> wrong current passwords
const accessTokenBlacklist = new Map<string, number>(); // tokenHash -> expiry timestamp

function getClientIp(req: Request): string {
  return (
    req.ip ||
    req.headers['x-forwarded-for']?.toString().split(',')[0]?.trim() ||
    'unknown'
  );
}

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function addToBlacklist(token: string, expiresInMs: number): void {
  const tokenHash = hashToken(token);
  const expiry = Date.now() + expiresInMs;
  accessTokenBlacklist.set(tokenHash, expiry);
}

function isBlacklisted(token: string): boolean {
  const tokenHash = hashToken(token);
  const expiry = accessTokenBlacklist.get(tokenHash);
  if (!expiry) return false;
  if (Date.now() > expiry) {
    accessTokenBlacklist.delete(tokenHash);
    return false;
  }
  return true;
}

// Cleanup expired blacklist and limiter entries periodically
setInterval(
  () => {
    const now = Date.now();
    for (const [tokenHash, expiry] of accessTokenBlacklist.entries()) {
      if (now > expiry) accessTokenBlacklist.delete(tokenHash);
    }
    for (const [key, record] of loginAttempts.entries()) {
      if (now > record.resetAt) loginAttempts.delete(key);
    }
  },
  60 * 60 * 1000,
); // every hour

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly auditService: AuditService,
  ) {}

  async login(dto: LoginDto, req: Request) {
    const ip = getClientIp(req);
    const email = dto.email.trim().toLowerCase();
    const retryAfter = takeLoginAttempt(loginAttempts, ip, email, Date.now());
    if (retryAfter !== null) {
      throw new UnauthorizedException(
        `Quá nhiều lần đăng nhập thất bại. Vui lòng thử lại sau ${retryAfter} giây.`,
      );
    }

    const user = await this.prisma.user.findUnique({
      where: { email },
      include: {
        roles: { include: { role: true } },
        profile: {
          include: {
            department: true,
            manager: { select: { id: true, fullName: true, email: true } },
          },
        },
      },
    });

    if (!user) {
      // Only someone who knows the password learns that a sign-up is still waiting
      const request = await this.prisma.accountRequest.findUnique({
        where: { email },
        select: { status: true, passwordHash: true },
      });
      if (
        request?.status === 'PENDING' &&
        request.passwordHash &&
        (await bcrypt.compare(dto.password, request.passwordHash))
      ) {
        await this.logFailedLogin(req, email, 'Đăng ký đang chờ duyệt');
        throw new UnauthorizedException('Tài khoản đang chờ Admin duyệt.');
      }
      await this.logFailedLogin(req, email, 'Email chưa có tài khoản');
      throw new UnauthorizedException('Email hoặc mật khẩu không chính xác');
    }
    const passwordMatches = await bcrypt.compare(
      dto.password,
      user.passwordHash,
    );
    if (!passwordMatches) {
      await this.logFailedLogin(req, email, 'Sai mật khẩu', user.id);
      throw new UnauthorizedException('Email hoặc mật khẩu không chính xác');
    }
    // Checked after the password, so only its owner learns that the account is locked
    if (!user.isActive) {
      await this.logFailedLogin(req, email, 'Tài khoản đã khóa', user.id);
      throw new UnauthorizedException('Tài khoản đã bị vô hiệu hóa');
    }

    releaseLoginAttempt(loginAttempts, ip, email);

    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    const roles = user.roles.map((r) => r.role.code);
    const payload = { sub: user.id, email: user.email, roles };

    const { accessToken, refreshToken } = await this.signTokens(payload);

    // Store refresh token hash in DB
    const refreshTokenHash = hashToken(refreshToken);
    const refreshExpiresIn = this.parseExpiresIn(
      process.env.JWT_REFRESH_EXPIRES_IN || '7d',
    );
    await this.prisma.refreshToken.create({
      data: {
        tokenHash: refreshTokenHash,
        userId: user.id,
        userAgent: req.headers['user-agent'],
        ipAddress: ip,
        expiresAt: new Date(Date.now() + refreshExpiresIn),
      },
    });

    await this.auditService.log({
      actorId: user.id,
      action: 'AUTH_LOGIN',
      entityType: 'User',
      entityId: user.id,
      metadata: { ipAddress: ip, userAgent: req.headers['user-agent'] },
    });

    return {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        avatarUrl: user.avatarUrl,
        roles,
        profile: user.profile,
      },
    };
  }

  /**
   * Has no actor, because nobody has proved who they are. Tries made while already locked are
   * not recorded, so the login limiter also caps how many entries a guessing run can add.
   */
  private async logFailedLogin(
    req: Request,
    email: string,
    reason: string,
    userId?: string,
  ) {
    const ip = getClientIp(req);
    const locked = loginWait(loginAttempts, ip, email, Date.now()) !== null;
    await this.auditService.log({
      action: 'AUTH_LOGIN_FAILED',
      entityType: 'User',
      entityId: userId,
      metadata: {
        email,
        reason,
        ...(locked && { blocked: true }),
        ipAddress: ip,
        userAgent: req.headers['user-agent'],
      },
    });
  }

  async refresh(refreshToken: string, req: Request) {
    try {
      // Verify JWT signature and expiry
      const payload = await this.jwtService.verifyAsync<{
        sub: string;
        email: string;
      }>(refreshToken, {
        secret: getJwtRefreshSecret(),
      });

      const { userId, tokens } = await this.prisma.$transaction(
        async (tx) => {
          // One rotation at a time per account, and never alongside a password reset: a
          // token works once, and a reset also revokes what a rotation has just issued
          await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${payload.sub} FOR NO KEY UPDATE`;

          // Check if refresh token exists in DB and not revoked
          const storedToken = await tx.refreshToken.findUnique({
            where: { tokenHash: hashToken(refreshToken) },
            include: {
              user: { include: { roles: { include: { role: true } } } },
            },
          });
          if (
            !storedToken ||
            storedToken.revokedAt ||
            storedToken.expiresAt < new Date()
          ) {
            throw new UnauthorizedException(
              'Refresh token đã hết hạn hoặc không hợp lệ',
            );
          }

          const user = storedToken.user;
          if (!user.isActive) {
            throw new UnauthorizedException('Tài khoản đã bị vô hiệu hóa');
          }

          // ROTATION: Revoke old refresh token
          await tx.refreshToken.update({
            where: { id: storedToken.id },
            data: { revokedAt: new Date() },
          });

          const roles = user.roles.map((r) => r.role.code);
          const signed = await this.signTokens({
            sub: user.id,
            email: user.email,
            roles,
          });

          // Store new refresh token hash
          const refreshExpiresIn = this.parseExpiresIn(
            process.env.JWT_REFRESH_EXPIRES_IN || '7d',
          );
          await tx.refreshToken.create({
            data: {
              tokenHash: hashToken(signed.refreshToken),
              userId: user.id,
              userAgent: req.headers['user-agent'],
              ipAddress: getClientIp(req),
              expiresAt: new Date(Date.now() + refreshExpiresIn),
            },
          });
          return { userId: user.id, tokens: signed };
        },
        { maxWait: 10_000, timeout: 15_000 },
      );

      await this.auditService.log({
        actorId: userId,
        action: 'AUTH_REFRESH',
        entityType: 'User',
        entityId: userId,
      });

      return {
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
      };
    } catch (error) {
      // Only a bad token ends the session. A database error must stay a 500,
      // or a short outage would sign everyone out.
      if (!(error instanceof JsonWebTokenError)) throw error;
      throw new UnauthorizedException(
        'Refresh token đã hết hạn hoặc không hợp lệ',
      );
    }
  }

  async logout(userId: string, accessToken: string, refreshToken?: string) {
    // Blacklist access token until its natural expiry
    const accessPayload = this.jwtService.decode<{ exp?: number }>(accessToken);
    if (accessPayload?.exp) {
      const expiresInMs = accessPayload.exp * 1000 - Date.now();
      if (expiresInMs > 0) {
        addToBlacklist(accessToken, expiresInMs);
      }
    }

    // Revoke refresh token if provided
    if (refreshToken) {
      const refreshTokenHash = hashToken(refreshToken);
      await this.prisma.refreshToken.updateMany({
        where: { tokenHash: refreshTokenHash, userId },
        data: { revokedAt: new Date() },
      });
    }

    await this.auditService.log({
      actorId: userId,
      action: 'AUTH_LOGOUT',
      entityType: 'User',
      entityId: userId,
    });

    return { message: 'Đăng xuất thành công' };
  }

  async revokeAllRefreshTokens(userId: string) {
    // The same lock as refresh(), so a rotation in flight cannot slip a token past this
    await this.prisma.$transaction([
      this.prisma
        .$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR NO KEY UPDATE`,
      this.prisma.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);

    await this.auditService.log({
      actorId: userId,
      action: 'AUTH_REVOKE_ALL_SESSIONS',
      entityType: 'User',
      entityId: userId,
    });

    return { message: 'Đã thu hồi tất cả phiên đăng nhập' };
  }

  async getMe(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        roles: { include: { role: true } },
        profile: {
          include: {
            department: true,
            manager: { select: { id: true, fullName: true, email: true } },
          },
        },
      },
    });
    if (!user) {
      throw new UnauthorizedException('Không tìm thấy tài khoản');
    }
    return {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      avatarUrl: user.avatarUrl,
      isActive: user.isActive,
      lastLoginAt: user.lastLoginAt,
      roles: user.roles.map((r) => r.role.code),
      profile: user.profile,
    };
  }

  async changePassword(userId: string, dto: ChangePasswordDto) {
    // Someone holding a stolen session must not be able to guess the password here
    const wait = takeRateSlot(
      passwordChecks,
      userId,
      Date.now(),
      MAX_FAILURES_PER_ACCOUNT,
      LOGIN_WINDOW_MS,
    );
    if (wait !== null) {
      throw new HttpException(
        `Bạn đã nhập sai mật khẩu hiện tại quá nhiều lần. Vui lòng thử lại sau ${Math.ceil(wait / 60)} phút.`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new UnauthorizedException('Không tìm thấy tài khoản');
    }
    const ok = await bcrypt.compare(dto.currentPassword, user.passwordHash);
    if (!ok) {
      throw new BadRequestException('Mật khẩu hiện tại không đúng');
    }
    passwordChecks.delete(userId);
    const passwordHash = await bcrypt.hash(dto.newPassword, 10);
    await this.prisma.user.update({
      where: { id: userId },
      data: { passwordHash },
    });

    // Revoke all refresh tokens on password change
    await this.revokeAllRefreshTokens(userId);

    await this.auditService.log({
      actorId: userId,
      action: 'AUTH_CHANGE_PASSWORD',
      entityType: 'User',
      entityId: userId,
    });
    return { message: 'Đổi mật khẩu thành công. Vui lòng đăng nhập lại.' };
  }

  // For JwtStrategy to check blacklist
  isAccessTokenBlacklisted(token: string): boolean {
    return isBlacklisted(token);
  }

  /**
   * `jwtid` keeps every token unique: without it, two logins in the same second
   * produce identical tokens and the second one breaks the unique `tokenHash`.
   */
  private async signTokens(payload: {
    sub: string;
    email: string;
    roles: RoleCode[];
  }) {
    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(payload, {
        secret: getJwtAccessSecret(),
        expiresIn: (process.env.JWT_ACCESS_EXPIRES_IN || '1d') as any,
        jwtid: crypto.randomUUID(),
      }),
      this.jwtService.signAsync(payload, {
        secret: getJwtRefreshSecret(),
        expiresIn: (process.env.JWT_REFRESH_EXPIRES_IN || '7d') as any,
        jwtid: crypto.randomUUID(),
      }),
    ]);
    return { accessToken, refreshToken };
  }

  private parseExpiresIn(expiresIn: string): number {
    const match = expiresIn.match(/^(\d+)([smhd])$/);
    if (!match) return 7 * 24 * 60 * 60 * 1000; // default 7 days
    const value = parseInt(match[1], 10);
    const unit = match[2];
    switch (unit) {
      case 's':
        return value * 1000;
      case 'm':
        return value * 60 * 1000;
      case 'h':
        return value * 60 * 60 * 1000;
      case 'd':
        return value * 24 * 60 * 60 * 1000;
      default:
        return 7 * 24 * 60 * 60 * 1000;
    }
  }
}
