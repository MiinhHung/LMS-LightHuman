export type RoleCode = 'ADMIN' | 'HR_ADMIN' | 'MENTOR' | 'LEARNER';

export type ProgramType = 'ONBOARDING' | 'KNOWLEDGE';

export type EmploymentStatus = 'ACTIVE' | 'PROBATION' | 'INTERN' | 'INACTIVE';

export const EMPLOYMENT_LABELS: Record<EmploymentStatus, string> = {
  ACTIVE: 'Chính thức',
  PROBATION: 'Thử việc',
  INTERN: 'Thực tập',
  INACTIVE: 'Ngừng làm việc',
};

export type CourseStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';

export type ProgressStatus =
  'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED' | 'OVERDUE';

export type LessonType = 'VIDEO' | 'PDF';

export type QuestionType =
  'SINGLE_CHOICE' | 'MULTIPLE_CHOICE' | 'TRUE_FALSE' | 'ESSAY';

export type QuizAttemptStatus =
  'IN_PROGRESS' | 'SUBMITTED' | 'PENDING_REVIEW' | 'GRADED';

export type TrainingSessionStatus =
  'DRAFT' | 'OPEN' | 'FULL' | 'COMPLETED' | 'CANCELLED';

export type RegistrationStatus =
  'PENDING' | 'CONFIRMED' | 'WAITLISTED' | 'CANCELLED' | 'REJECTED';

export type AttendanceStatus = 'PRESENT' | 'ABSENT';

export const ROLE_LABELS: Record<RoleCode, string> = {
  ADMIN: 'Quản trị viên',
  HR_ADMIN: 'HR / Đào tạo',
  MENTOR: 'Mentor / Trainer',
  LEARNER: 'Học viên',
};

export const PROGRESS_STATUS_LABELS: Record<ProgressStatus, string> = {
  NOT_STARTED: 'Chưa bắt đầu',
  IN_PROGRESS: 'Đang học',
  COMPLETED: 'Hoàn thành',
  OVERDUE: 'Quá hạn',
};

export const REGISTRATION_STATUS_LABELS: Record<RegistrationStatus, string> = {
  PENDING: 'Chờ xác nhận',
  CONFIRMED: 'Đã đăng ký',
  WAITLISTED: 'Danh sách chờ',
  CANCELLED: 'Đã hủy',
  REJECTED: 'Từ chối',
};

export const SESSION_STATUS_LABELS: Record<TrainingSessionStatus, string> = {
  DRAFT: 'Bản nháp',
  OPEN: 'Mở đăng ký',
  FULL: 'Đủ chỗ',
  COMPLETED: 'Đã diễn ra',
  CANCELLED: 'Đã hủy',
};

export const DEFAULT_SYSTEM_SETTINGS = {
  VIDEO_COMPLETION_PERCENT: '80',
  PDF_REQUIRE_CONFIRM: 'true',
  QUIZ_DEFAULT_PASSING_SCORE: '80',
  QUIZ_DEFAULT_MAX_ATTEMPTS: '3',
  SESSION_CANCEL_HOURS_BEFORE: '24',
  SESSION_WAITLIST_ENABLED: 'true',
} as const;
