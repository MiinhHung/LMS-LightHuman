import { daysFromToday, fromDateInput, toDateInput } from '@/lib/dates';
import type {
  AttendanceStatus,
  RegistrationStatus,
  TrainingSessionStatus,
} from '@/lib/shared';

export type SessionFormat = 'ONLINE' | 'OFFLINE';

export const FORMAT_LABELS: Record<SessionFormat, string> = {
  OFFLINE: 'Trực tiếp',
  ONLINE: 'Trực tuyến',
};

interface SessionBase {
  id: string;
  title: string;
  topic: string;
  sessionDate: string;
  startTime: string;
  endTime: string;
  format: SessionFormat;
  locationOrLink: string | null;
  capacity: number;
  status: TrainingSessionStatus;
  trainer: { id: string; fullName: string } | null;
}

export interface SessionSummary extends SessionBase {
  confirmedCount: number;
  registrations: { status: RegistrationStatus }[];
}

export interface Registration {
  id: string;
  userId: string;
  status: RegistrationStatus;
  user: {
    fullName: string;
    email: string;
    profile: { department: { name: string } | null } | null;
  };
}

export interface SessionDetail extends SessionBase {
  description: string | null;
  objectives: string | null;
  requireApproval: boolean;
  registrationDeadline: string | null;
  registrations: Registration[];
  attendances: {
    userId: string;
    status: AttendanceStatus;
    note: string | null;
  }[];
}

/** Nothing runs on a schedule: a class whose day has passed stays "open" in the database. */
export function shownStatus(
  session: Pick<SessionBase, 'status' | 'sessionDate'>,
): TrainingSessionStatus {
  const taking = session.status === 'OPEN' || session.status === 'FULL';
  return taking && daysFromToday(session.sessionDate) < 0
    ? 'COMPLETED'
    : session.status;
}

export const countByStatus = (
  registrations: { status: RegistrationStatus }[],
  status: RegistrationStatus,
) => registrations.filter((r) => r.status === status).length;

export function splitByDate(sessions: SessionSummary[]) {
  const byDate = (a: SessionSummary, b: SessionSummary) =>
    a.sessionDate.localeCompare(b.sessionDate) ||
    a.startTime.localeCompare(b.startTime);
  const isUpcoming = (s: SessionSummary) => daysFromToday(s.sessionDate) >= 0;
  return {
    upcoming: sessions.filter(isUpcoming).sort(byDate),
    past: sessions.filter((s) => !isUpcoming(s)).sort((a, b) => byDate(b, a)),
  };
}

export function groupRegistrations(registrations: Registration[]) {
  const of = (...statuses: RegistrationStatus[]) =>
    registrations.filter((r) => statuses.includes(r.status));
  return {
    pending: of('PENDING'),
    confirmed: of('CONFIRMED'),
    waitlisted: of('WAITLISTED'),
    dropped: of('CANCELLED', 'REJECTED'),
  };
}

// ---------- form ----------

export interface SessionForm {
  title: string;
  topic: string;
  description: string;
  objectives: string;
  trainerId: string;
  sessionDate: string;
  startTime: string;
  endTime: string;
  format: SessionFormat;
  locationOrLink: string;
  capacity: string;
  requireApproval: boolean;
  registrationDeadline: string;
}

export const EMPTY_FORM: SessionForm = {
  title: '',
  topic: '',
  description: '',
  objectives: '',
  trainerId: '',
  sessionDate: '',
  startTime: '09:00',
  endTime: '11:00',
  format: 'OFFLINE',
  locationOrLink: '',
  capacity: '25',
  requireApproval: false,
  registrationDeadline: '',
};

export function toForm(session: SessionDetail): SessionForm {
  return {
    title: session.title,
    topic: session.topic,
    description: session.description ?? '',
    objectives: session.objectives ?? '',
    trainerId: session.trainer?.id ?? '',
    sessionDate: toDateInput(session.sessionDate),
    startTime: session.startTime,
    endTime: session.endTime,
    format: session.format,
    locationOrLink: session.locationOrLink ?? '',
    capacity: String(session.capacity),
    requireApproval: session.requireApproval,
    registrationDeadline: toDateInput(session.registrationDeadline),
  };
}

/** A message per wrong field, '' for the others. */
export function checkForm(
  form: SessionForm,
  saved: SessionForm,
): Record<string, string> {
  // Older classes may hold a deadline after their day; only a new choice is refused
  const movedDates =
    form.sessionDate !== saved.sessionDate ||
    form.registrationDeadline !== saved.registrationDeadline;
  const endTooEarly = form.endTime <= form.startTime;
  return {
    title: form.title.trim() ? '' : 'Nhập tên lớp.',
    topic: form.topic.trim() ? '' : 'Nhập chủ đề.',
    sessionDate: !form.sessionDate
      ? 'Chọn ngày học.'
      : form.sessionDate !== saved.sessionDate &&
          daysFromToday(form.sessionDate) < 0
        ? 'Ngày học đã qua.'
        : '',
    startTime: form.startTime ? '' : 'Chọn giờ bắt đầu.',
    endTime: !form.endTime
      ? 'Chọn giờ kết thúc.'
      : endTooEarly
        ? 'Giờ kết thúc phải sau giờ bắt đầu.'
        : '',
    capacity: /^[1-9]\d*$/.test(form.capacity.trim())
      ? ''
      : 'Nhập số nguyên từ 1 trở lên.',
    registrationDeadline:
      movedDates && form.registrationDeadline > form.sessionDate
        ? 'Hạn đăng ký không được sau ngày học.'
        : '',
  };
}

export function toPayload(form: SessionForm) {
  return {
    title: form.title.trim(),
    topic: form.topic.trim(),
    description: form.description.trim() || null,
    objectives: form.objectives.trim() || null,
    trainerId: form.trainerId || null,
    sessionDate: form.sessionDate,
    startTime: form.startTime,
    endTime: form.endTime,
    format: form.format,
    locationOrLink: form.locationOrLink.trim() || null,
    capacity: Number(form.capacity),
    requireApproval: form.requireApproval,
    registrationDeadline: fromDateInput(form.registrationDeadline),
  };
}

/** Only what was edited: sending an untouched date can tell learners the class has moved. */
export function changedPayload(form: SessionForm, saved: SessionForm) {
  const before: Record<string, unknown> = toPayload(saved);
  return Object.fromEntries(
    Object.entries(toPayload(form)).filter(
      ([field, value]) => value !== before[field],
    ),
  );
}

// ---------- attendance ----------

export interface Mark {
  status: AttendanceStatus | null;
  note: string;
}

export const NO_MARK: Mark = { status: null, note: '' };

export function savedMarks(session: SessionDetail): Record<string, Mark> {
  return Object.fromEntries(
    session.attendances.map((a) => [
      a.userId,
      { status: a.status, note: a.note ?? '' },
    ]),
  );
}

export const isSameMark = (a: Mark, b: Mark) =>
  a.status === b.status && a.note.trim() === b.note.trim();
