import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CourseStatus, ProgramType, RoleCode } from '@prisma/client';
import { CurrentUser, Roles } from '../../common/decorators/auth.decorators';
import {
  AssignCourseDto,
  CreateCourseDto,
  CreateLessonDto,
  CreateModuleDto,
  CreateProgramDto,
  ReorderDto,
  UpdateCourseDto,
  UpdateLessonDto,
  UpdateModuleDto,
  UpdateProgramDto,
} from './dto/programs.dto';
import { ProgramsService } from './programs.service';

@ApiTags('Chương trình & Khóa học')
@ApiBearerAuth()
@Controller()
export class ProgramsController {
  constructor(private readonly programsService: ProgramsService) {}

  @Get('programs')
  @ApiOperation({ summary: 'Danh sách chương trình đào tạo' })
  @ApiQuery({
    name: 'type',
    required: false,
    enum: ProgramType,
    description: 'Lọc theo loại chương trình',
  })
  @ApiQuery({
    name: 'includeDraft',
    required: false,
    type: Boolean,
    description: 'Có bao gồm bản nháp (chỉ ADMIN/HR_ADMIN/MENTOR)',
  })
  @ApiResponse({ status: 200, description: 'Danh sách chương trình' })
  listPrograms(
    @Query('type') type?: ProgramType,
    @Query('includeDraft') includeDraft?: string,
    @CurrentUser('roles') roles: RoleCode[] = [],
    @CurrentUser('id') userId?: string,
  ) {
    const isStaff =
      roles.includes(RoleCode.ADMIN) ||
      roles.includes(RoleCode.HR_ADMIN) ||
      roles.includes(RoleCode.MENTOR);
    return this.programsService.listPrograms(
      type,
      includeDraft === 'true' && isStaff,
      isStaff ? undefined : userId,
    );
  }

  @Post('programs')
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN)
  @ApiOperation({ summary: 'Tạo chương trình đào tạo mới' })
  @ApiResponse({ status: 201, description: 'Chương trình đã tạo' })
  @ApiResponse({ status: 403, description: 'Không có quyền' })
  createProgram(
    @Body() dto: CreateProgramDto,
    @CurrentUser('id') actorId: string,
  ) {
    return this.programsService.createProgram(dto, actorId);
  }

  @Patch('programs/:id')
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN)
  @ApiOperation({ summary: 'Cập nhật chương trình đào tạo' })
  @ApiParam({ name: 'id', description: 'ID chương trình' })
  @ApiResponse({ status: 200, description: 'Chương trình đã cập nhật' })
  @ApiResponse({ status: 404, description: 'Không tìm thấy chương trình' })
  updateProgram(
    @Param('id') id: string,
    @Body() dto: UpdateProgramDto,
    @CurrentUser('id') actorId: string,
  ) {
    return this.programsService.updateProgram(id, dto, actorId);
  }

  @Get('courses')
  @ApiOperation({ summary: 'Danh sách khóa học' })
  @ApiQuery({
    name: 'programId',
    required: false,
    description: 'Lọc theo chương trình',
  })
  @ApiQuery({
    name: 'programType',
    required: false,
    enum: ProgramType,
    description: 'Lọc theo loại chương trình',
  })
  @ApiQuery({
    name: 'status',
    required: false,
    enum: CourseStatus,
    description: 'Lọc theo trạng thái',
  })
  @ApiQuery({
    name: 'category',
    required: false,
    description: 'Lọc theo danh mục',
  })
  @ApiQuery({
    name: 'q',
    required: false,
    description: 'Tìm kiếm theo tiêu đề/mô tả',
  })
  @ApiResponse({ status: 200, description: 'Danh sách khóa học' })
  listCourses(
    @Query('programId') programId?: string,
    @Query('programType') programType?: ProgramType,
    @Query('status') status?: CourseStatus,
    @Query('category') category?: string,
    @Query('q') q?: string,
    @CurrentUser('id') userId: string = '',
    @CurrentUser('roles') roles: RoleCode[] = [],
  ) {
    return this.programsService.listCourses({
      programId,
      programType,
      status,
      category,
      q,
      userId,
      roles,
    });
  }

  @Get('courses/:id')
  @ApiOperation({
    summary: 'Chi tiết khóa học (kèm module, bài học, quiz, bài thực hành)',
  })
  @ApiParam({ name: 'id', description: 'ID khóa học' })
  @ApiResponse({ status: 200, description: 'Chi tiết khóa học' })
  @ApiResponse({ status: 403, description: 'Không có quyền truy cập' })
  @ApiResponse({ status: 404, description: 'Không tìm thấy khóa học' })
  getCourse(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
    @CurrentUser('roles') roles: RoleCode[],
  ) {
    return this.programsService.getCourseDetail(id, userId, roles);
  }

  /** Archived modules and lessons of a course, so the editor can restore them. */
  @Get('courses/:id/archived')
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN)
  @ApiOperation({
    summary: 'Lấy nội dung đã lưu trữ của khóa học (module & bài học)',
  })
  @ApiParam({ name: 'id', description: 'ID khóa học' })
  @ApiResponse({
    status: 200,
    description: 'Danh sách module và bài học đã lưu trữ',
  })
  getArchived(@Param('id') id: string) {
    return this.programsService.getArchivedContent(id);
  }

  @Post('courses')
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN)
  @ApiOperation({ summary: 'Tạo khóa học mới' })
  @ApiResponse({ status: 201, description: 'Khóa học đã tạo' })
  createCourse(
    @Body() dto: CreateCourseDto,
    @CurrentUser('id') actorId: string,
  ) {
    return this.programsService.createCourse(dto, actorId);
  }

  @Patch('courses/:id')
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN)
  @ApiOperation({ summary: 'Cập nhật khóa học' })
  @ApiParam({ name: 'id', description: 'ID khóa học' })
  @ApiResponse({ status: 200, description: 'Khóa học đã cập nhật' })
  @ApiResponse({ status: 404, description: 'Không tìm thấy khóa học' })
  updateCourse(
    @Param('id') id: string,
    @Body() dto: UpdateCourseDto,
    @CurrentUser('id') actorId: string,
  ) {
    return this.programsService.updateCourse(id, dto, actorId);
  }

  @Delete('courses/:id')
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN)
  @ApiOperation({ summary: 'Lưu trữ khóa học (soft delete)' })
  @ApiParam({ name: 'id', description: 'ID khóa học' })
  @ApiResponse({ status: 200, description: 'Khóa học đã lưu trữ' })
  @ApiResponse({ status: 404, description: 'Không tìm thấy khóa học' })
  archiveCourse(@Param('id') id: string, @CurrentUser('id') actorId: string) {
    return this.programsService.archiveCourse(id, actorId);
  }

  @Post('courses/:id/assign')
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN)
  @ApiOperation({ summary: 'Giao khóa học cho nhân viên/phòng ban' })
  @ApiParam({ name: 'id', description: 'ID khóa học' })
  @ApiResponse({ status: 201, description: 'Đã giao khóa học' })
  assignCourse(
    @Param('id') id: string,
    @Body() dto: AssignCourseDto,
    @CurrentUser('id') actorId: string,
  ) {
    return this.programsService.assignCourse(id, dto, actorId);
  }

  @Post('courses/:courseId/modules')
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN)
  @ApiOperation({ summary: 'Tạo module mới trong khóa học' })
  @ApiParam({ name: 'courseId', description: 'ID khóa học' })
  @ApiResponse({ status: 201, description: 'Module đã tạo' })
  createModule(
    @Param('courseId') courseId: string,
    @Body() dto: CreateModuleDto,
    @CurrentUser('id') actorId: string,
  ) {
    return this.programsService.createModule(courseId, dto, actorId);
  }

  @Put('courses/:courseId/modules/reorder')
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN)
  @ApiOperation({ summary: 'Sắp xếp lại thứ tự module' })
  @ApiParam({ name: 'courseId', description: 'ID khóa học' })
  @ApiResponse({ status: 200, description: 'Đã sắp xếp lại' })
  reorderModules(
    @Param('courseId') courseId: string,
    @Body() dto: ReorderDto,
    @CurrentUser('id') actorId: string,
  ) {
    return this.programsService.reorderModules(
      courseId,
      dto.orderedIds,
      actorId,
    );
  }

  @Patch('modules/:id')
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN)
  @ApiOperation({ summary: 'Cập nhật module' })
  @ApiParam({ name: 'id', description: 'ID module' })
  @ApiResponse({ status: 200, description: 'Module đã cập nhật' })
  @ApiResponse({ status: 404, description: 'Không tìm thấy module' })
  updateModule(
    @Param('id') id: string,
    @Body() dto: UpdateModuleDto,
    @CurrentUser('id') actorId: string,
  ) {
    return this.programsService.updateModule(id, dto, actorId);
  }

  @Post('modules/:moduleId/lessons')
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN)
  @ApiOperation({ summary: 'Tạo bài học mới trong module' })
  @ApiParam({ name: 'moduleId', description: 'ID module' })
  @ApiResponse({ status: 201, description: 'Bài học đã tạo' })
  createLesson(
    @Param('moduleId') moduleId: string,
    @Body() dto: CreateLessonDto,
    @CurrentUser('id') actorId: string,
  ) {
    return this.programsService.createLesson(moduleId, dto, actorId);
  }

  @Put('modules/:moduleId/lessons/reorder')
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN)
  @ApiOperation({ summary: 'Sắp xếp lại thứ tự bài học' })
  @ApiParam({ name: 'moduleId', description: 'ID module' })
  @ApiResponse({ status: 200, description: 'Đã sắp xếp lại' })
  reorderLessons(
    @Param('moduleId') moduleId: string,
    @Body() dto: ReorderDto,
    @CurrentUser('id') actorId: string,
  ) {
    return this.programsService.reorderLessons(
      moduleId,
      dto.orderedIds,
      actorId,
    );
  }

  @Patch('lessons/:id')
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN)
  @ApiOperation({ summary: 'Cập nhật bài học' })
  @ApiParam({ name: 'id', description: 'ID bài học' })
  @ApiResponse({ status: 200, description: 'Bài học đã cập nhật' })
  @ApiResponse({ status: 404, description: 'Không tìm thấy bài học' })
  updateLesson(
    @Param('id') id: string,
    @Body() dto: UpdateLessonDto,
    @CurrentUser('id') actorId: string,
  ) {
    return this.programsService.updateLesson(id, dto, actorId);
  }
}
