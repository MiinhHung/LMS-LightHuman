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
import { Roles } from '../../common/decorators/auth.decorators';
import { PrismaService } from '../../prisma/prisma.service';
import {
  CreateDepartmentDto,
  UpdateDepartmentDto,
} from './dto/departments.dto';

@Controller('departments')
export class DepartmentsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  findAll() {
    return this.prisma.department.findMany({
      include: { _count: { select: { employees: true } } },
      orderBy: { name: 'asc' },
    });
  }

  @Post()
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN)
  async create(@Body() dto: CreateDepartmentDto) {
    const exists = await this.prisma.department.findUnique({
      where: { code: dto.code.trim().toUpperCase() },
    });
    if (exists) {
      throw new ConflictException('Mã phòng ban đã tồn tại');
    }
    return this.prisma.department.create({
      data: {
        code: dto.code.trim().toUpperCase(),
        name: dto.name.trim(),
        description: dto.description ?? null,
      },
    });
  }

  @Patch(':id')
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN)
  async update(@Param('id') id: string, @Body() dto: UpdateDepartmentDto) {
    const dept = await this.prisma.department.findUnique({ where: { id } });
    if (!dept) throw new NotFoundException('Không tìm thấy phòng ban');
    return this.prisma.department.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description }
          : {}),
      },
    });
  }

  @Delete(':id')
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN)
  async remove(@Param('id') id: string) {
    const dept = await this.prisma.department.findUnique({ where: { id } });
    if (!dept) throw new NotFoundException('Không tìm thấy phòng ban');
    await this.prisma.department.delete({ where: { id } });
    return { message: 'Đã xóa phòng ban' };
  }
}
