import { Controller, Get, Query } from '@nestjs/common';
import { RoleCode } from '@prisma/client';
import { Roles } from '../../common/decorators/auth.decorators';
import { AuditService } from './audit.service';

@Controller('audit-logs')
@Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN)
export class AuditController {
  constructor(private readonly auditService: AuditService) {}

  @Get()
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
