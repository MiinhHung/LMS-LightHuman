import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import {
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { RoleCode } from '@prisma/client';
import { CurrentUser, Roles } from '../../common/decorators/auth.decorators';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import {
  CreateDepartmentDto,
  UpdateDepartmentDto,
} from './dto/departments.dto';

@ApiTags('Phòng ban')
@ApiBearerAuth()
@Controller('departments')
export class DepartmentsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Danh sách phòng ban (kèm số lượng nhân viên)' })
  @ApiResponse({ status: 200, description: 'Danh sách phòng ban' })
  findAll() {
    return this.prisma.department.findMany({
      include: { _count: { select: { employees: true } } },
      orderBy: { name: 'asc' },
    });
  }

  @Post()
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN)
  @ApiOperation({ summary: 'Tạo phòng ban mới' })
  @ApiResponse({ status: 201, description: 'Phòng ban đã tạo' })
  @ApiResponse({ status: 409, description: 'Mã phòng ban đã tồn tại' })
  async create(
    @Body() dto: CreateDepartmentDto,
    @CurrentUser('id') actorId: string,
  ) {
    const exists = await this.prisma.department.findUnique({
      where: { code: dto.code.trim().toUpperCase() },
    });
    if (exists) {
      throw new ConflictException('Mã phòng ban đã tồn tại');
    }
    const dept = await this.prisma.department.create({
      data: {
        code: dto.code.trim().toUpperCase(),
        name: dto.name.trim(),
        description: dto.description ?? null,
      },
    });
    await this.auditService.log({
      actorId,
      action: 'DEPARTMENT_CREATED',
      entityType: 'Department',
      entityId: dept.id,
      metadata: { code: dept.code, name: dept.name },
    });
    return dept;
  }

  @Patch(':id')
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN)
  @ApiOperation({ summary: 'Cập nhật phòng ban' })
  @ApiParam({ name: 'id', description: 'ID phòng ban' })
  @ApiResponse({ status: 200, description: 'Đã cập nhật' })
  @ApiResponse({ status: 404, description: 'Không tìm thấy phòng ban' })
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateDepartmentDto,
    @CurrentUser('id') actorId: string,
  ) {
    const dept = await this.prisma.department.findUnique({ where: { id } });
    if (!dept) throw new NotFoundException('Không tìm thấy phòng ban');
    const updated = await this.prisma.department.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description }
          : {}),
      },
    });
    await this.auditService.log({
      actorId,
      action: 'DEPARTMENT_UPDATED',
      entityType: 'Department',
      entityId: id,
      metadata: { code: updated.code, ...dto },
    });
    return updated;
  }

  @Delete(':id')
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN)
  @ApiOperation({ summary: 'Xóa phòng ban' })
  @ApiParam({ name: 'id', description: 'ID phòng ban' })
  @ApiResponse({ status: 200, description: 'Đã xóa phòng ban' })
  @ApiResponse({ status: 404, description: 'Không tìm thấy phòng ban' })
  async remove(@Param('id') id: string, @CurrentUser('id') actorId: string) {
    const dept = await this.prisma.department.findUnique({
      where: { id },
      include: { _count: { select: { employees: true } } },
    });
    if (!dept) throw new NotFoundException('Không tìm thấy phòng ban');
    if (dept._count.employees > 0) {
      throw new ConflictException(
        `Phòng ban còn ${dept._count.employees} nhân viên. Hãy chuyển họ sang phòng ban khác rồi xóa.`,
      );
    }
    await this.prisma.department.delete({ where: { id } });
    await this.auditService.log({
      actorId,
      action: 'DEPARTMENT_DELETED',
      entityType: 'Department',
      entityId: id,
      metadata: { code: dept.code, name: dept.name },
    });
    return { message: 'Đã xóa phòng ban' };
  }
}
