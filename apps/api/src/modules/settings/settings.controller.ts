import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Put,
} from '@nestjs/common';
import { RoleCode } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { CurrentUser, Roles } from '../../common/decorators/auth.decorators';
import { UpdateSettingsDto } from './dto/settings.dto';
import { SettingsService } from './settings.service';

@Controller('settings')
export class SettingsController {
  constructor(
    private readonly settingsService: SettingsService,
    private readonly auditService: AuditService,
  ) {}

  @Get()
  getAll() {
    return this.settingsService.getAll();
  }

  @Put()
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN)
  async updateMany(
    @Body() dto: UpdateSettingsDto,
    @CurrentUser('id') actorId: string,
  ) {
    const unknown = dto.items.filter(
      (i) => !this.settingsService.isKnownKey(i.key),
    );
    if (unknown.length > 0) {
      throw new BadRequestException(
        `Cài đặt không tồn tại: ${unknown.map((i) => i.key).join(', ')}`,
      );
    }
    const res = await this.settingsService.upsertMany(dto.items, actorId);
    await this.auditService.log({
      actorId,
      action: 'SETTINGS_UPDATED',
      entityType: 'SystemSetting',
      metadata: { keys: dto.items.map((i) => i.key) },
    });
    return res;
  }
}
