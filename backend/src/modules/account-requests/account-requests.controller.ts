import { Body, Controller, Get, Param, Post, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RoleCode } from '@prisma/client';
import type { Request } from 'express';
import {
  CurrentUser,
  Public,
  Roles,
} from '../../common/decorators/auth.decorators';
import { AccountRequestsService } from './account-requests.service';
import { CreateAccountRequestDto } from './dto/account-requests.dto';

@ApiTags('Đăng ký tài khoản')
@Controller('account-requests')
export class AccountRequestsController {
  constructor(private readonly service: AccountRequestsService) {}

  @Public()
  @Post()
  @ApiOperation({ summary: 'Gửi yêu cầu đăng ký tài khoản (chờ duyệt)' })
  submit(@Body() dto: CreateAccountRequestDto, @Req() req: Request) {
    return this.service.submit(dto, req.ip || 'unknown');
  }

  @Get()
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Danh sách yêu cầu đang chờ duyệt' })
  findPending() {
    return this.service.findPending();
  }

  @Post(':id/approve')
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Duyệt yêu cầu và tạo tài khoản học viên' })
  approve(@Param('id') id: string, @CurrentUser('id') actorId: string) {
    return this.service.approve(id, actorId);
  }

  @Post(':id/reject')
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Từ chối yêu cầu đăng ký' })
  reject(@Param('id') id: string, @CurrentUser('id') actorId: string) {
    return this.service.reject(id, actorId);
  }
}
