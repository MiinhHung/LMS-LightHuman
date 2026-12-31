import {
  ApiBearerAuth,
  ApiOperation,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Controller, Get, Query } from '@nestjs/common';
import { RoleCode } from '@prisma/client';
import { Roles } from '../../common/decorators/auth.decorators';
import { AuditService } from './audit.service';

@ApiTags('Nhật ký hệ thống')
@ApiBearerAuth()
@Controller('audit-logs')
@Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN)
export class AuditController {
  constructor(private readonly auditService: AuditService) {}

  @Get()
  @ApiOperation({ summary: 'Danh sách nhật ký kiểm toán (chỉ ADMIN/HR_ADMIN)' })
  @ApiQuery({
    name: 'entityType',
    required: false,
    description: 'Lọc theo loại entity (User, Course, ...)',
  })
  @ApiQuery({
    name: 'actorId',
    required: false,
    description: 'Lọc theo ID người thực hiện',
  })
  @ApiQuery({ name: 'page', required: false, example: 1, description: 'Trang' })
  @ApiQuery({
    name: 'limit',
    required: false,
    example: 20,
    description: 'Số lượng mỗi trang',
  })
  @ApiResponse({ status: 200, description: 'Danh sách audit log' })
  findAll(
    @Query('entityType') entityType?: string,
    @Query('actorId') actorId?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.auditService.findAll({
      entityType,
      actorId,
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 20,
    });
  }
}
