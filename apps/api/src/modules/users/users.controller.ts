import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { EmploymentStatus, RoleCode } from '@prisma/client';
import { CurrentUser, Roles } from '../../common/decorators/auth.decorators';
import {
  CreateUserDto,
  ResetPasswordDto,
  UpdateUserDto,
} from './dto/users.dto';
import { UsersService } from './users.service';

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN, RoleCode.MENTOR)
  findAll(
    @Query('q') q?: string,
    @Query('departmentId') departmentId?: string,
    @Query('roleCode') roleCode?: RoleCode,
    @Query('isActive') isActive?: string,
    @Query('employmentStatus') employmentStatus?: EmploymentStatus,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.usersService.findAll({
      q,
      departmentId,
      roleCode,
      isActive,
      employmentStatus,
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 20,
    });
  }

  @Get('my-mentees')
  @Roles(RoleCode.MENTOR, RoleCode.HR_ADMIN, RoleCode.ADMIN)
  myMentees(@CurrentUser('id') mentorId: string) {
    return this.usersService.findMyMentees(mentorId);
  }

  @Get(':id')
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN, RoleCode.MENTOR)
  findOne(@Param('id') id: string) {
    return this.usersService.findOne(id);
  }

  @Post()
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN)
  create(
    @Body() dto: CreateUserDto,
    @CurrentUser('id') actorId: string,
    @CurrentUser('roles') actorRoles: RoleCode[],
  ) {
    return this.usersService.create(dto, actorId, actorRoles);
  }

  @Patch(':id')
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN)
  update(
    @Param('id') id: string,
    @Body() dto: UpdateUserDto,
    @CurrentUser('id') actorId: string,
    @CurrentUser('roles') actorRoles: RoleCode[],
  ) {
    return this.usersService.update(id, dto, actorId, actorRoles);
  }

  @Post(':id/reset-password')
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN)
  resetPassword(
    @Param('id') id: string,
    @Body() dto: ResetPasswordDto,
    @CurrentUser('id') actorId: string,
  ) {
    return this.usersService.resetPassword(id, dto.newPassword, actorId);
  }

  @Post('import')
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN)
  @UseInterceptors(FileInterceptor('file'))
  importEmployees(
    @UploadedFile() file: Express.Multer.File,
    @CurrentUser('id') actorId: string,
  ) {
    if (!file) {
      throw new BadRequestException('Vui lòng chọn file CSV hoặc Excel');
    }
    return this.usersService.importEmployeesFromBuffer(file.buffer, actorId);
  }
}
