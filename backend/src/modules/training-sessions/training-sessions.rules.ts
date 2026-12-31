import { AttendanceStatus, RegistrationStatus } from '@prisma/client';
import {
  ATTENDANCE_LABELS,
  REGISTRATION_LABELS,
} from '../reports/reports.rules';

export function isSessionFull(
  confirmedCount: number,
  capacity: number,
): boolean {
  return confirmedCount >= capacity;
}

/** Both are HH:mm, so plain string comparison orders them. */
export function classHoursProblem(
  startTime: string,
  endTime: string,
): string | null {
  return endTime > startTime ? null : 'Giờ kết thúc phải sau giờ bắt đầu';
}

/** Days are yyyy-mm-dd, so plain string comparison orders them. */
export function classDateProblem(change: {
  day: string;
  today: string;
  /** the date is being set or moved */
  isNewDay: boolean;
  /** the class is being opened for sign-up */
  opens: boolean;
}): string | null {
  return change.day < change.today && (change.isNewDay || change.opens)
    ? 'Ngày học đã qua. Hãy chọn từ hôm nay trở đi'
    : null;
}

/** A class of today can still be joined; days are yyyy-mm-dd. */
export function classSignupProblem(day: string, today: string): string | null {
  return day < today ? 'Lớp đã diễn ra nên không nhận đăng ký nữa' : null;
}

/** The rows of one class's export, in the words the screen shows. */
export function classExportRows(
  registrations: Array<{
    userId: string;
    status: RegistrationStatus;
    user: {
      fullName: string;
      email: string;
      profile: { department: { name: string } | null } | null;
    };
  }>,
  attendances: Array<{
    userId: string;
    status: AttendanceStatus;
    note: string | null;
  }>,
) {
  const attended = new Map(attendances.map((a) => [a.userId, a]));
  return registrations.map((r, idx) => {
    const attendance = attended.get(r.userId);
    return {
      STT: idx + 1,
      'Họ tên': r.user.fullName,
      Email: r.user.email,
      'Phòng ban': r.user.profile?.department?.name || '',
      'Trạng thái đăng ký': REGISTRATION_LABELS[r.status],
      'Điểm danh': attendance
        ? ATTENDANCE_LABELS[attendance.status]
        : 'Chưa điểm danh',
      'Ghi chú': attendance?.note || '',
    };
  });
}

/**
 * How many waiting learners move up, and to what. A class that needs approval only queues
 * them for HR, never more than the seats still free.
 */
export function waitlistPromotion(
  seats: { capacity: number; confirmed: number; pending: number },
  requireApproval: boolean,
): { count: number; status: 'CONFIRMED' | 'PENDING' } {
  const taken = seats.confirmed + (requireApproval ? seats.pending : 0);
  return {
    count: Math.max(0, seats.capacity - taken),
    status: requireApproval ? 'PENDING' : 'CONFIRMED',
  };
}
