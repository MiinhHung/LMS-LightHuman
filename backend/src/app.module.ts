import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { AccountRequestsModule } from './modules/account-requests/account-requests.module';
import { AssignmentsModule } from './modules/assignments/assignments.module';
import { AuditModule } from './modules/audit/audit.module';
import { AuthModule } from './modules/auth/auth.module';
import { JwtAuthGuard, RolesGuard } from './common/guards/auth.guards';
import { RateLimitGuard } from './common/guards/rate-limit.guard';
import { DepartmentsModule } from './modules/departments/departments.module';
import { MediaModule } from './modules/media/media.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { PrismaModule } from './prisma/prisma.module';
import { ProgramsModule } from './modules/programs/programs.module';
import { ProgressModule } from './modules/progress/progress.module';
import { QuizzesModule } from './modules/quizzes/quizzes.module';
import { ReportsModule } from './modules/reports/reports.module';
import { SettingsModule } from './modules/settings/settings.module';
import { TrainingSessionsModule } from './modules/training-sessions/training-sessions.module';
import { UsersModule } from './modules/users/users.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env'],
    }),
    PrismaModule,
    AuditModule,
    SettingsModule,
    NotificationsModule,
    AuthModule,
    UsersModule,
    AccountRequestsModule,
    DepartmentsModule,
    MediaModule,
    ProgramsModule,
    ProgressModule,
    QuizzesModule,
    AssignmentsModule,
    TrainingSessionsModule,
    ReportsModule,
  ],
  // Guards run in this order: the limiter needs the user that JwtAuthGuard loads
  providers: [
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: RateLimitGuard,
    },
    {
      provide: APP_GUARD,
      useClass: RolesGuard,
    },
  ],
})
export class AppModule {}
