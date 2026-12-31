import { toDateInput } from '@/lib/dates';
import { firstPasswordIssue } from '@/lib/password';
import type { EmploymentStatus, RoleCode } from '@/lib/shared';

export interface Department {
  id: string;
  code: string;
  name: string;
  description: string | null;
  _count: { employees: number };
}

export interface StaffMember {
  id: string;
  email: string;
  fullName: string;
  isActive: boolean;
  lastLoginAt: string | null;
  roleCodes: RoleCode[];
  profile: {
    employeeCode: string | null;
    departmentId: string | null;
    jobTitle: string | null;
    managerId: string | null;
    hireDate: string | null;
    employmentStatus: EmploymentStatus;
    phone: string | null;
    department: { id: string; name: string } | null;
    manager: { id: string; fullName: string } | null;
  } | null;
}

/** What each role can do, as the backend's @Roles decorators grant it. */
export const ROLE_OPTIONS: { value: RoleCode; hint: string }[] = [
  { value: 'LEARNER', hint: 'Học các khóa được giao.' },
  { value: 'MENTOR', hint: 'Chấm bài, điểm danh, đánh giá KPI.' },
  {
    value: 'HR_ADMIN',
    hint: 'Quản lý khóa học, lớp học, nhân viên và báo cáo.',
  },
  { value: 'ADMIN', hint: 'Như HR, thêm quyền cấp và sửa tài khoản ADMIN.' },
];

export interface StaffForm {
  fullName: string;
  email: string;
  password: string;
  roleCodes: RoleCode[];
  departmentId: string;
  jobTitle: string;
  employeeCode: string;
  managerId: string;
  employmentStatus: EmploymentStatus;
  hireDate: string;
  phone: string;
}

export const EMPTY_STAFF: StaffForm = {
  fullName: '',
  email: '',
  password: '',
  roleCodes: ['LEARNER'],
  departmentId: '',
  jobTitle: '',
  employeeCode: '',
  managerId: '',
  employmentStatus: 'ACTIVE',
  hireDate: '',
  phone: '',
};

/** Always in the order of ROLE_OPTIONS, so two forms with the same roles compare equal. */
export function orderRoles(roles: RoleCode[]): RoleCode[] {
  return ROLE_OPTIONS.map((o) => o.value).filter((r) => roles.includes(r));
}

export function toStaffForm(user: StaffMember): StaffForm {
  const profile = user.profile;
  return {
    fullName: user.fullName,
    email: user.email,
    password: '',
    roleCodes: orderRoles(user.roleCodes),
    departmentId: profile?.departmentId ?? '',
    jobTitle: profile?.jobTitle ?? '',
    employeeCode: profile?.employeeCode ?? '',
    managerId: profile?.managerId ?? '',
    employmentStatus: profile?.employmentStatus ?? 'ACTIVE',
    hireDate: toDateInput(profile?.hireDate ?? null),
    phone: profile?.phone ?? '',
  };
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Error texts by field; an empty text means the field is fine. */
export function checkStaff(
  form: StaffForm,
  creating: boolean,
): Partial<Record<keyof StaffForm, string>> {
  return {
    fullName: form.fullName.trim() ? '' : 'Nhập họ và tên.',
    email:
      !creating || EMAIL.test(form.email.trim())
        ? ''
        : 'Nhập email đúng dạng, ví dụ ten@lighthuman.vn.',
    password: creating ? (firstPasswordIssue(form.password) ?? '') : '',
    roleCodes: form.roleCodes.length ? '' : 'Chọn ít nhất một vai trò.',
  };
}

/** A new account: fields left empty are not sent at all. */
export function createPayload(form: StaffForm) {
  return {
    ...Object.fromEntries(
      Object.entries(form).filter(([, value]) => value !== ''),
    ),
    fullName: form.fullName.trim(),
    email: form.email.trim(),
  };
}

/** The API clears these with null; an empty string would be stored or refused. */
const CLEARABLE = [
  'departmentId',
  'jobTitle',
  'employeeCode',
  'managerId',
  'hireDate',
  'phone',
] as const;

/** Only what was changed, so saving cannot undo somebody else's edit of another field. */
export function changedStaff(form: StaffForm, saved: StaffForm) {
  const changes: Record<string, unknown> = {};
  for (const key of Object.keys(form) as (keyof StaffForm)[]) {
    if (JSON.stringify(form[key]) === JSON.stringify(saved[key])) continue;
    const cleared =
      (CLEARABLE as readonly string[]).includes(key) && form[key] === '';
    changes[key] = cleared ? null : form[key];
  }
  return changes;
}
