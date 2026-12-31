import { DEFAULT_SYSTEM_SETTINGS } from '@/lib/shared';

export interface SettingRow {
  key: string;
  value: string;
  defaultValue: string;
  description: string | null;
}

type Key = keyof typeof DEFAULT_SYSTEM_SETTINGS;

export type SettingField = { key: Key; label: string; hint?: string } & (
  { kind: 'switch' } | { kind: 'number'; min: number; max?: number }
);

/** Each hint says what the backend does with the value. */
export const SETTING_GROUPS: {
  title: string;
  note?: string;
  fields: SettingField[];
}[] = [
  {
    title: 'Học bài',
    fields: [
      {
        key: 'VIDEO_COMPLETION_PERCENT',
        label: 'Phần trăm video phải xem',
        hint: 'Xem đủ mức này thì bài video được tính là học xong.',
        kind: 'number',
        min: 1,
        max: 100,
      },
      {
        key: 'PDF_REQUIRE_CONFIRM',
        label: 'Bài PDF phải xác nhận đã đọc',
        hint: 'Khi tắt, chỉ cần mở tài liệu là tính học xong.',
        kind: 'switch',
      },
    ],
  },
  {
    title: 'Bài kiểm tra',
    note: 'Hai mức này chỉ áp dụng cho bài kiểm tra tạo sau khi lưu. Bài đã có thì sửa trong khóa học.',
    fields: [
      {
        key: 'QUIZ_DEFAULT_PASSING_SCORE',
        label: 'Điểm đạt (%)',
        kind: 'number',
        min: 0,
        max: 100,
      },
      {
        key: 'QUIZ_DEFAULT_MAX_ATTEMPTS',
        label: 'Số lần được làm',
        kind: 'number',
        min: 1,
      },
    ],
  },
  {
    title: 'Lớp Training',
    fields: [
      {
        key: 'SESSION_CANCEL_HOURS_BEFORE',
        label: 'Hạn tự hủy đăng ký (giờ)',
        hint: 'Còn ít giờ hơn mức này thì học viên không tự hủy được.',
        kind: 'number',
        min: 0,
      },
      {
        key: 'SESSION_WAITLIST_ENABLED',
        label: 'Danh sách chờ',
        hint: 'Lớp đủ chỗ thì người đăng ký sau vào danh sách chờ.',
        kind: 'switch',
      },
    ],
  },
];

/** The API stores any text and ignores what it cannot read, so the form has to check. */
export function settingError(field: SettingField, value: string): string {
  if (field.kind === 'switch') return '';
  const { min, max } = field;
  const number = Number(value);
  const ok =
    /^\d+$/.test(value.trim()) &&
    number >= min &&
    (max === undefined || number <= max);
  if (ok) return '';
  return max === undefined
    ? `Nhập số nguyên từ ${min} trở lên.`
    : `Nhập số nguyên từ ${min} đến ${max}.`;
}

export function shownValue(field: SettingField, value: string): string {
  if (field.kind !== 'switch') return value;
  return value === 'true' ? 'Bật' : 'Tắt';
}
