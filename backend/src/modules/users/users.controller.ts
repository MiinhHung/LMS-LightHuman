import {
  ApiBearerAuth,
  ApiConsumes,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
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
import { EmploymentStatus, RoleCode } from '@prisma/client';
import { CurrentUser, Roles } from '../../common/decorators/auth.decorators';
import { LimitedFileInterceptor } from '../../common/interceptors/limited-file.interceptor';
import {
  CreateUserDto,
  ResetPasswordDto,
  UpdateUserDto,
} from './dto/users.dto';
import { UsersService } from './users.service';

/** An employee sheet with thousands of rows is well under 1 MB. */
const IMPORT_MAX_MB = 5;

@ApiTags('Nhân viên & Tài khoản')
@ApiBearerAuth()
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN, RoleCode.MENTOR)
  @ApiOperation({
    summary: 'Danh sách nhân viên (có phân trang, tìm kiếm, lọc)',
  })
  @ApiQuery({
    name: 'q',
    required: false,
    description: 'Tìm kiếm theo tên/email',
  })
  @ApiQuery({
    name: 'departmentId',
    required: false,
    description: 'Lọc theo phòng ban',
  })
  @ApiQuery({
    name: 'roleCode',
    required: false,
    enum: RoleCode,
    description: 'Lọc theo vai trò',
  })
  @ApiQuery({
    name: 'isActive',
    required: false,
    type: Boolean,
    description: 'Lọc theo trạng thái hoạt động',
  })
  @ApiQuery({
    name: 'employmentStatus',
    required: false,
    enum: EmploymentStatus,
    description: 'Lọc theo trạng thái việc làm',
  })
  @ApiQuery({ name: 'page', required: false, example: 1, description: 'Trang' })
  @ApiQuery({
    name: 'limit',
    required: false,
    example: 20,
    description: 'Số lượng mỗi trang',
  })
  @ApiResponse({ status: 200, description: 'Danh sách nhân viên' })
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
  @ApiOperation({ summary: 'Danh sách học viên được phụ trách (cho mentor)' })
  @ApiResponse({ status: 200, description: 'Danh sách mentee' })
  myMentees(@CurrentUser('id') mentorId: string) {
    return this.usersService.findMyMentees(mentorId);
  }

  @Get(':id')
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN, RoleCode.MENTOR)
  @ApiOperation({ summary: 'Chi tiết nhân viên' })
  @ApiParam({ name: 'id', description: 'ID nhân viên' })
  @ApiResponse({ status: 200, description: 'Thông tin chi tiết' })
  @ApiResponse({ status: 404, description: 'Không tìm thấy nhân viên' })
  findOne(@Param('id') id: string) {
    return this.usersService.findOne(id);
  }

  @Post()
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN)
  @ApiOperation({
    summary: 'Tạo nhân viên mới (chỉ ADMIN có thể gán role ADMIN)',
  })
  @ApiResponse({ status: 201, description: 'Nhân viên đã tạo' })
  @ApiResponse({ status: 403, description: 'Không có quyền gán role ADMIN' })
  create(
    @Body() dto: CreateUserDto,
    @CurrentUser('id') actorId: string,
    @CurrentUser('roles') actorRoles: RoleCode[],
  ) {
    return this.usersService.create(dto, actorId, actorRoles);
  }

  @Patch(':id')
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN)
  @ApiOperation({ summary: 'Cập nhật nhân viên' })
  @ApiParam({ name: 'id', description: 'ID nhân viên' })
  @ApiResponse({ status: 200, description: 'Đã cập nhật' })
  @ApiResponse({ status: 403, description: 'Không có quyền gán role ADMIN' })
  @ApiResponse({ status: 404, description: 'Không tìm thấy nhân viên' })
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
  @ApiOperation({
    summary: 'Đặt lại mật khẩu cho nhân viên',
  })
  @ApiParam({ name: 'id', description: 'ID nhân viên' })
  @ApiResponse({ status: 200, description: 'Đã đặt lại mật khẩu' })
  @ApiResponse({ status: 404, description: 'Không tìm thấy nhân viên' })
  resetPassword(
    @Param('id') id: string,
    @Body() dto: ResetPasswordDto,
    @CurrentUser('id') actorId: string,
    @CurrentUser('roles') actorRoles: RoleCode[],
  ) {
    return this.usersService.resetPassword(
      id,
      dto.newPassword,
      actorId,
      actorRoles,
    );
  }

  @Post('import')
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN)
  @UseInterceptors(LimitedFileInterceptor(() => IMPORT_MAX_MB))
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Nhập nhân viên từ file CSV/Excel' })
  @ApiResponse({ status: 200, description: 'Kết quả nhập' })
  @ApiResponse({ status: 400, description: 'File không hợp lệ' })
  @ApiResponse({ status: 413, description: 'File vượt giới hạn dung lượng' })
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
