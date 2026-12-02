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
} from './dto/programs.dto';
import { ProgramsService } from './programs.service';

@Controller()
export class ProgramsController {
  constructor(private readonly programsService: ProgramsService) {}

  @Get('programs')
  listPrograms(
    @Query('type') type?: ProgramType,
    @Query('includeDraft') includeDraft?: string,
    @CurrentUser('roles') roles: RoleCode[] = [],
  ) {
    const canViewDraft =
      includeDraft === 'true' &&
      (roles.includes(RoleCode.ADMIN) ||
        roles.includes(RoleCode.HR_ADMIN) ||
        roles.includes(RoleCode.MENTOR));
    return this.programsService.listPrograms(type, canViewDraft);
  }

  @Post('programs')
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN)
  createProgram(
    @Body() dto: CreateProgramDto,
    @CurrentUser('id') actorId: string,
  ) {
    return this.programsService.createProgram(dto, actorId);
  }

  @Patch('programs/:id')
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN)
  updateProgram(
    @Param('id') id: string,
    @Body() dto: any,
    @CurrentUser('id') actorId: string,
  ) {
    return this.programsService.updateProgram(id, dto, actorId);
  }

  @Get('courses')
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
  getArchived(@Param('id') id: string) {
    return this.programsService.getArchivedContent(id);
  }

  @Post('courses')
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN)
  createCourse(
    @Body() dto: CreateCourseDto,
    @CurrentUser('id') actorId: string,
  ) {
    return this.programsService.createCourse(dto, actorId);
  }

  @Patch('courses/:id')
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN)
  updateCourse(
    @Param('id') id: string,
    @Body() dto: UpdateCourseDto,
    @CurrentUser('id') actorId: string,
  ) {
    return this.programsService.updateCourse(id, dto, actorId);
  }

  @Delete('courses/:id')
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN)
  archiveCourse(@Param('id') id: string, @CurrentUser('id') actorId: string) {
    return this.programsService.archiveCourse(id, actorId);
  }

  @Post('courses/:id/assign')
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN)
  assignCourse(
    @Param('id') id: string,
    @Body() dto: AssignCourseDto,
    @CurrentUser('id') actorId: string,
  ) {
    return this.programsService.assignCourse(id, dto, actorId);
  }

  @Post('courses/:courseId/modules')
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN)
  createModule(
    @Param('courseId') courseId: string,
    @Body() dto: CreateModuleDto,
    @CurrentUser('id') actorId: string,
  ) {
    return this.programsService.createModule(courseId, dto, actorId);
  }

  @Put('courses/:courseId/modules/reorder')
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN)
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
  updateModule(
    @Param('id') id: string,
    @Body() dto: UpdateModuleDto,
    @CurrentUser('id') actorId: string,
  ) {
    return this.programsService.updateModule(id, dto, actorId);
  }

  @Post('modules/:moduleId/lessons')
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN)
  createLesson(
    @Param('moduleId') moduleId: string,
    @Body() dto: CreateLessonDto,
    @CurrentUser('id') actorId: string,
  ) {
    return this.programsService.createLesson(moduleId, dto, actorId);
  }

  @Put('modules/:moduleId/lessons/reorder')
  @Roles(RoleCode.ADMIN, RoleCode.HR_ADMIN)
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
  updateLesson(
    @Param('id') id: string,
    @Body() dto: UpdateLessonDto,
    @CurrentUser('id') actorId: string,
  ) {
    return this.programsService.updateLesson(id, dto, actorId);
  }
}
