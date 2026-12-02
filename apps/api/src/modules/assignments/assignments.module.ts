import { Module } from '@nestjs/common';
import { ProgressModule } from '../progress/progress.module';
import {
  AssignmentsController,
  ModuleAssignmentsController,
} from './assignments.controller';
import { AssignmentsService } from './assignments.service';

@Module({
  imports: [ProgressModule],
  controllers: [AssignmentsController, ModuleAssignmentsController],
  providers: [AssignmentsService],
  exports: [AssignmentsService],
})
export class AssignmentsModule {}
