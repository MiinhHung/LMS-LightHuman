import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { RoleCode } from '@prisma/client';
import type { Request } from 'express';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { getJwtAccessSecret } from '../../common/config/secrets';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthService } from './auth.service';

/** Takes "Bearer" in any case, so the blacklist has to read the header the same way. */
export const readBearerToken = ExtractJwt.fromAuthHeaderAsBearerToken();

export interface JwtPayload {
  sub: string;
  email: string;
  roles: RoleCode[];
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authService: AuthService,
  ) {
    super({
      jwtFromRequest: readBearerToken,
      ignoreExpiration: false,
      secretOrKey: getJwtAccessSecret(),
      passReqToCallback: true,
    });
  }

  async validate(req: Request, payload: JwtPayload) {
    // Check if access token is blacklisted (logout)
    const accessToken = readBearerToken(req);
    if (accessToken && this.authService.isAccessTokenBlacklisted(accessToken)) {
      throw new UnauthorizedException('Phiên đăng nhập đã bị thu hồi');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      include: {
        roles: { include: { role: true } },
      },
    });
    if (!user || !user.isActive) {
      throw new UnauthorizedException(
        'Tài khoản không tồn tại hoặc đã bị khóa',
      );
    }
    return {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      roles: user.roles.map((ur) => ur.role.code),
    };
  }
}
