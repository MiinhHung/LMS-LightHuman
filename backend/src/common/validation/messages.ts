// Turns class-validator errors into lines for people. No Nest imports: the unit tests cannot
// load them.
import type { ValidationError } from 'class-validator';

/**
 * Names of the fields a person fills in, as the forms label them. A field that is missing here
 * (ids, flags, playback positions) is one people cannot correct, so it gets the general line.
 */
const LABELS: Record<string, string> = {
  actualValue: 'kết quả KPI',
  allowedFileTypes: 'loại tệp',
  capacity: 'số chỗ',
  category: 'danh mục',
  code: 'mã phòng ban',
  comment: 'nhận xét',
  content: 'nội dung',
  currentPassword: 'mật khẩu hiện tại',
  dateOfBirth: 'ngày sinh',
  deadline: 'hạn hoàn thành',
  departmentId: 'phòng ban',
  departmentIds: 'phòng ban',
  description: 'mô tả',
  dueDate: 'hạn nộp',
  email: 'email',
  employeeCode: 'mã nhân viên',
  employmentStatus: 'tình trạng làm việc',
  endTime: 'giờ kết thúc',
  essayText: 'câu trả lời tự luận',
  estimatedMinutes: 'thời lượng ước tính',
  evaluationCriteria: 'tiêu chí chấm',
  explanation: 'giải thích',
  externalVideoUrl: 'đường dẫn video',
  extra: 'số lượt làm thêm',
  format: 'hình thức',
  fullName: 'họ và tên',
  gender: 'giới tính',
  graderComment: 'nhận xét',
  hireDate: 'ngày vào làm',
  instructions: 'yêu cầu',
  isAchieved: 'đánh giá đạt hay chưa đạt',
  jobTitle: 'chức danh',
  locationOrLink: 'địa điểm hoặc đường dẫn',
  managerId: 'mentor phụ trách',
  maxAttempts: 'số lượt làm bài',
  maxScore: 'điểm tối đa',
  name: 'tên phòng ban',
  newPassword: 'mật khẩu mới',
  note: 'ghi chú',
  notes: 'ghi chú',
  objectives: 'mục tiêu',
  options: 'phương án',
  passingScore: 'điểm đạt',
  password: 'mật khẩu',
  phone: 'số điện thoại',
  points: 'điểm',
  pointsAwarded: 'điểm chấm',
  postVideoUrl: 'đường dẫn video sau lớp',
  programId: 'chương trình',
  reason: 'lý do hủy',
  registrationDeadline: 'hạn đăng ký',
  roleCodes: 'vai trò',
  score: 'điểm',
  sessionDate: 'ngày học',
  showAnswerPolicy: 'cách xem đáp án',
  startDate: 'ngày bắt đầu',
  startTime: 'giờ bắt đầu',
  status: 'trạng thái',
  targetAudience: 'đối tượng',
  targetValue: 'ngưỡng KPI',
  timeLimitMinutes: 'thời gian làm bài',
  title: 'tên',
  topic: 'chủ đề',
  trainerId: 'giảng viên',
  type: 'loại',
  userIds: 'nhân viên',
  value: 'giá trị cài đặt',
};

/** Only the first rule that applies is told, so a wrong type comes before a wrong range. */
const RULES: [string, (label: string, limit?: string) => string][] = [
  ['isInt', (label) => `${label} phải là số nguyên`],
  ['isNumber', (label) => `${label} phải là số`],
  ['arrayMinSize', (label, limit) => `hãy chọn ít nhất ${limit} ${label}`],
  ['min', (label, limit) => `${label} không được nhỏ hơn ${limit}`],
  ['max', (label, limit) => `${label} không được lớn hơn ${limit}`],
];

const GENERAL_LINE = 'Có dữ liệu không hợp lệ, hãy tải lại trang rồi thử lại';

/** Text written in a DTO is Vietnamese; class-validator's own text never has an accent. */
const isOurs = (text: string) => /[^\x00-\x7F]/.test(text);

const capitalize = (text: string) => text[0].toUpperCase() + text.slice(1);

function linesFor({ property, value, constraints }: ValidationError): string[] {
  if (!constraints) return [];
  const ours = Object.values(constraints).filter(isOurs);
  if (ours.length > 0) return ours;

  const label = LABELS[property];
  if (!label) return [];
  if (value === undefined || value === null || value === '') {
    return [`Thiếu ${label}`];
  }
  const rule = RULES.find(([name]) => name in constraints);
  if (!rule) return [capitalize(`${label} không hợp lệ`)];
  const [name, write] = rule;
  // class-validator ends these texts with the limit: "capacity must not be less than 1"
  const limit = constraints[name].match(/-?\d+(\.\d+)?/)?.[0];
  return [capitalize(write(label, limit))];
}

/** Errors of nested objects sit in `children`. */
const flatten = (errors: ValidationError[]): ValidationError[] =>
  errors.flatMap((error) => [error, ...flatten(error.children ?? [])]);

/** What the person who sent the data reads, without repeats. */
export function validationMessages(errors: ValidationError[]): string[] {
  const lines = new Set(flatten(errors).flatMap(linesFor));
  return lines.size > 0 ? [...lines] : [GENERAL_LINE];
}

/** The original texts with their path, for the server log. */
export function validationDetails(errors: ValidationError[]): string {
  const texts = (list: ValidationError[], parent = ''): string[] =>
    list.flatMap((error) => [
      ...Object.values(error.constraints ?? {}).map((text) => parent + text),
      ...texts(error.children ?? [], `${parent}${error.property}.`),
    ]);
  return texts(errors).slice(0, 5).join('; ');
}
