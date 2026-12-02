import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EmploymentStatus, Prisma, RoleCode } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import * as XLSX from 'xlsx';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateUserDto, UpdateUserDto } from './dto/users.dto';

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async findAll(query: {
    q?: string;
    departmentId?: string;
    roleCode?: RoleCode;
    isActive?: string;
    employmentStatus?: EmploymentStatus;
    page?: number;
    limit?: number;
  }) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));

    const where: Prisma.UserWhereInput = {};
    if (query.q) {
      where.OR = [
        { fullName: { contains: query.q, mode: 'insensitive' } },
        { email: { contains: query.q, mode: 'insensitive' } },
        {
          profile: {
            employeeCode: { contains: query.q, mode: 'insensitive' },
          },
        },
      ];
    }
    if (query.isActive !== undefined && query.isActive !== '') {
      where.isActive = query.isActive === 'true';
    }
    if (query.roleCode) {
      where.roles = { some: { role: { code: query.roleCode } } };
    }
    if (query.departmentId || query.employmentStatus) {
      where.profile = {
        ...(query.departmentId ? { departmentId: query.departmentId } : {}),
        ...(query.employmentStatus
          ? { employmentStatus: query.employmentStatus }
          : {}),
      };
    }

    const [items, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where,
        select: {
          id: true,
          email: true,
          fullName: true,
          avatarUrl: true,
          isActive: true,
          lastLoginAt: true,
          createdAt: true,
          roles: { include: { role: true } },
          profile: {
            include: {
              department: true,
              manager: { select: { id: true, fullName: true, email: true } },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.user.count({ where }),
    ]);

    return {
      items: items.map((u) => ({
        ...u,
        roleCodes: u.roles.map((r) => r.role.code),
      })),
      total,
      page,
      limit,
    };
  }

  async findMyMentees(mentorId: string) {
    const profiles = await this.prisma.employeeProfile.findMany({
      where: { managerId: mentorId },
      include: {
        department: true,
        user: {
          select: {
            id: true,
            email: true,
            fullName: true,
            isActive: true,
            assignedCourses: {
              include: { course: { select: { id: true, title: true } } },
            },
          },
        },
      },
    });
    return profiles;
  }

  async findOne(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        email: true,
        fullName: true,
        avatarUrl: true,
        isActive: true,
        lastLoginAt: true,
        createdAt: true,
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
      throw new NotFoundException('Không tìm thấy nhân viên');
    }
    return {
      ...user,
      roleCodes: user.roles.map((r) => r.role.code),
    };
  }

  async create(dto: CreateUserDto, actorId: string, actorRoles: RoleCode[]) {
    if (
      dto.roleCodes.includes(RoleCode.ADMIN) &&
      !actorRoles.includes(RoleCode.ADMIN)
    ) {
      throw new ForbiddenException(
        'Chỉ Quản trị viên hệ thống (ADMIN) mới được cấp quyền ADMIN',
      );
    }

    const email = dto.email.trim().toLowerCase();
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new ConflictException('Email đã tồn tại trong hệ thống');
    }

    const roles = await this.prisma.role.findMany({
      where: { code: { in: dto.roleCodes } },
    });
    if (roles.length !== dto.roleCodes.length) {
      throw new BadRequestException('Vai trò không hợp lệ');
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);

    const created = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email,
          passwordHash,
          fullName: dto.fullName.trim(),
          isActive: true,
          roles: {
            create: roles.map((r) => ({ roleId: r.id })),
          },
          profile: {
            create: {
              employeeCode: dto.employeeCode || null,
              departmentId: dto.departmentId || null,
              jobTitle: dto.jobTitle || null,
              managerId: dto.managerId || null,
              hireDate: dto.hireDate ? new Date(dto.hireDate) : null,
              employmentStatus: dto.employmentStatus ?? EmploymentStatus.ACTIVE,
              phone: dto.phone || null,
            },
          },
        },
        include: {
          roles: { include: { role: true } },
          profile: { include: { department: true } },
        },
      });
      return user;
    });

    await this.auditService.log({
      actorId,
      action: 'USER_CREATED',
      entityType: 'User',
      entityId: created.id,
      metadata: { email: created.email, roles: dto.roleCodes },
    });

    return this.findOne(created.id);
  }

  async update(
    id: string,
    dto: UpdateUserDto,
    actorId: string,
    actorRoles: RoleCode[],
  ) {
    const existing = await this.prisma.user.findUnique({
      where: { id },
      include: { roles: { include: { role: true } } },
    });
    if (!existing) {
      throw new NotFoundException('Không tìm thấy nhân viên');
    }

    if (
      dto.roleCodes &&
      dto.roleCodes.includes(RoleCode.ADMIN) &&
      !actorRoles.includes(RoleCode.ADMIN)
    ) {
      throw new ForbiddenException(
        'Chỉ Quản trị viên hệ thống (ADMIN) mới được gán quyền ADMIN',
      );
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id },
        data: {
          ...(dto.fullName !== undefined
            ? { fullName: dto.fullName.trim() }
            : {}),
          ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        },
      });

      if (dto.roleCodes && dto.roleCodes.length > 0) {
        const roles = await tx.role.findMany({
          where: { code: { in: dto.roleCodes } },
        });
        await tx.userRole.deleteMany({ where: { userId: id } });
        await tx.userRole.createMany({
          data: roles.map((r) => ({ userId: id, roleId: r.id })),
        });
      }

      await tx.employeeProfile.upsert({
        where: { userId: id },
        update: {
          ...(dto.employeeCode !== undefined
            ? { employeeCode: dto.employeeCode || null }
            : {}),
          ...(dto.departmentId !== undefined
            ? { departmentId: dto.departmentId }
            : {}),
          ...(dto.jobTitle !== undefined ? { jobTitle: dto.jobTitle } : {}),
          ...(dto.managerId !== undefined ? { managerId: dto.managerId } : {}),
          ...(dto.hireDate !== undefined
            ? { hireDate: dto.hireDate ? new Date(dto.hireDate) : null }
            : {}),
          ...(dto.employmentStatus !== undefined
            ? { employmentStatus: dto.employmentStatus }
            : {}),
          ...(dto.phone !== undefined ? { phone: dto.phone } : {}),
        },
        create: {
          userId: id,
          employeeCode: dto.employeeCode || null,
          departmentId: dto.departmentId || null,
          jobTitle: dto.jobTitle || null,
          managerId: dto.managerId || null,
          hireDate: dto.hireDate ? new Date(dto.hireDate) : null,
          employmentStatus: dto.employmentStatus ?? EmploymentStatus.ACTIVE,
          phone: dto.phone || null,
        },
      });
    });

    await this.auditService.log({
      actorId,
      action: 'USER_UPDATED',
      entityType: 'User',
      entityId: id,
      metadata: { ...dto },
    });

    return this.findOne(id);
  }

  async resetPassword(id: string, newPassword: string, actorId: string) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) throw new NotFoundException('Không tìm thấy nhân viên');

    const passwordHash = await bcrypt.hash(newPassword, 10);
    await this.prisma.user.update({
      where: { id },
      data: { passwordHash },
    });

    await this.auditService.log({
      actorId,
      action: 'USER_PASSWORD_RESET',
      entityType: 'User',
      entityId: id,
    });

    return { message: 'Đặt lại mật khẩu thành công' };
  }

  async importEmployeesFromBuffer(buffer: Buffer, actorId: string) {
    const wb = XLSX.read(buffer, { type: 'buffer' });
    const firstSheet = wb.SheetNames[0];
    if (!firstSheet) {
      throw new BadRequestException('File không có dữ liệu');
    }

    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(
      wb.Sheets[firstSheet],
    );
    const learnerRole = await this.prisma.role.findUnique({
      where: { code: RoleCode.LEARNER },
    });
    if (!learnerRole) {
      throw new BadRequestException('Thiếu vai trò LEARNER trong hệ thống');
    }

    let createdCount = 0;
    const errors: Array<{ row: number; email?: string; reason: string }> = [];

    for (let idx = 0; idx < rows.length; idx++) {
      const row = rows[idx];
      const email = String(row.email || row.Email || '')
        .trim()
        .toLowerCase();
      const fullName = String(
        row.fullName || row.hoTen || row['Họ tên'] || '',
      ).trim();

      if (!email || !fullName) {
        errors.push({
          row: idx + 2,
          email,
          reason: 'Thiếu email hoặc họ tên',
        });
        continue;
      }

      const exists = await this.prisma.user.findUnique({ where: { email } });
      if (exists) {
        errors.push({ row: idx + 2, email, reason: 'Email đã tồn tại' });
        continue;
      }

      const defaultPass = String(row.password || 'LightHuman@2026');
      const passwordHash = await bcrypt.hash(defaultPass, 10);

      let departmentId: string | null = null;
      const deptCode = String(row.departmentCode || row.phongBan || '').trim();
      if (deptCode) {
        const dept = await this.prisma.department.findFirst({
          where: {
            OR: [{ code: deptCode }, { name: deptCode }],
          },
        });
        departmentId = dept?.id ?? null;
      }

      await this.prisma.user.create({
        data: {
          email,
          fullName,
          passwordHash,
          isActive: true,
          roles: { create: [{ roleId: learnerRole.id }] },
          profile: {
            create: {
              employeeCode: row.employeeCode
                ? String(row.employeeCode).trim()
                : null,
              jobTitle: row.jobTitle ? String(row.jobTitle).trim() : null,
              departmentId,
              employmentStatus: EmploymentStatus.ACTIVE,
            },
          },
        },
      });
      createdCount++;
    }

    await this.auditService.log({
      actorId,
      action: 'USERS_IMPORTED',
      entityType: 'User',
      metadata: { createdCount, errorCount: errors.length },
    });

    return { createdCount, errors };
  }
}
