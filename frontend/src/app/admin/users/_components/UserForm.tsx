'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  CheckField,
  FieldGroup,
  SelectField,
  TextField,
  withSaved,
} from '@/app/admin/_components/fields';
import {
  btnPrimary,
  btnSecondary,
  FieldError,
  formCls,
  Notice,
  StickyBar,
} from '@/app/admin/_components/ui';
import { useLeaveGuard } from '@/app/admin/_components/use-leave-guard';
import { useResource } from '@/app/admin/_components/use-resource';
import { PageHeader, Panel } from '@/components/ui/layout';
import { ListSkeleton, LoadError } from '@/components/ui/list';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { apiFetch, errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { editedSince } from '@/lib/edits';
import {
  EMPLOYMENT_LABELS,
  ROLE_LABELS,
  type EmploymentStatus,
  type RoleCode,
} from '@/lib/shared';
import { AccountPanel } from './AccountPanel';
import {
  changedStaff,
  checkStaff,
  createPayload,
  EMPTY_STAFF,
  orderRoles,
  ROLE_OPTIONS,
  toStaffForm,
  type Department,
  type StaffForm,
  type StaffMember,
} from './staff';

const LIST = '/admin/users';
const LEAVE_MESSAGE =
  'Thông tin nhân viên bạn vừa nhập sẽ mất nếu bạn rời trang.';

interface FieldsProps {
  form: StaffForm;
  errors: ReturnType<typeof checkStaff>;
  set: (edits: Partial<StaffForm>) => void;
}

function AccountFields({
  form,
  errors,
  set,
  creating,
}: FieldsProps & { creating: boolean }) {
  return (
    <FieldGroup title="Tài khoản">
      <TextField
        label="Họ và tên"
        value={form.fullName}
        onChange={(fullName) => set({ fullName })}
        error={errors.fullName}
      />
      {creating ? (
        <>
          <TextField
            label="Email đăng nhập"
            value={form.email}
            onChange={(email) => set({ email })}
            error={errors.email}
          />
          <TextField
            label="Mật khẩu tạm"
            hint="8 đến 12 ký tự, có số và ký tự đặc biệt. Gửi cho nhân viên và nhắc họ đổi sau khi đăng nhập."
            value={form.password}
            onChange={(password) => set({ password })}
            error={errors.password}
          />
        </>
      ) : (
        <p className="text-[14px] text-muted">
          Email đăng nhập{' '}
          <span className="break-all font-medium text-ink">{form.email}</span>{' '}
          không đổi được.
        </p>
      )}
    </FieldGroup>
  );
}

/** Why a role box cannot be changed by the person signed in, if it cannot. */
function roleLock(
  role: RoleCode,
  actorRoles: RoleCode[],
  ownRoles: RoleCode[] | null,
): string | null {
  if (role === 'ADMIN' && !actorRoles.includes('ADMIN')) {
    return 'Chỉ Quản trị viên mới cấp được quyền này.';
  }
  const managing = role === 'ADMIN' || role === 'HR_ADMIN';
  return managing && ownRoles?.includes(role)
    ? 'Bạn không thể tự gỡ quyền này của mình.'
    : null;
}

function RoleFields({
  form,
  errors,
  set,
  ownRoles,
}: FieldsProps & {
  /** the saved roles when people edit themselves, otherwise null */
  ownRoles: RoleCode[] | null;
}) {
  const { user } = useAuth();
  const actorRoles = user?.roles ?? [];
  const toggle = (role: RoleCode, checked: boolean) =>
    set({
      roleCodes: orderRoles(
        checked
          ? [...form.roleCodes, role]
          : form.roleCodes.filter((r) => r !== role),
      ),
    });

  return (
    <FieldGroup title="Vai trò">
      <div>
        {ROLE_OPTIONS.map(({ value, hint }) => {
          const lock = roleLock(value, actorRoles, ownRoles);
          return (
            <CheckField
              key={value}
              label={ROLE_LABELS[value]}
              hint={lock ?? hint}
              disabled={lock !== null}
              invalid={Boolean(errors.roleCodes)}
              checked={form.roleCodes.includes(value)}
              onChange={(checked) => toggle(value, checked)}
            />
          );
        })}
        {errors.roleCodes && (
          <FieldError id="role-error">{errors.roleCodes}</FieldError>
        )}
      </div>
    </FieldGroup>
  );
}

function WorkFields({ form, set, user }: FieldsProps & { user?: StaffMember }) {
  const departments = useResource<Department[]>('/departments');
  const mentors = useResource<{ items: { id: string; fullName: string }[] }>(
    '/users?roleCode=MENTOR&isActive=true&limit=100',
  );
  const profile = user?.profile;
  const departmentOptions = withSaved(
    [
      { value: '', label: 'Chưa có phòng ban' },
      ...(departments.data ?? []).map((d) => ({ value: d.id, label: d.name })),
    ],
    profile?.department
      ? { value: profile.department.id, label: profile.department.name }
      : null,
  );
  // Somebody who has since lost the role must still show as the current choice
  const mentorOptions = withSaved(
    [
      { value: '', label: 'Chưa phân công' },
      ...(mentors.data?.items ?? [])
        .filter((m) => m.id !== user?.id)
        .map((m) => ({ value: m.id, label: m.fullName })),
    ],
    profile?.manager
      ? { value: profile.manager.id, label: profile.manager.fullName }
      : null,
  );
  const loadFailed = 'Chưa tải được danh sách. Tải lại trang để chọn.';

  return (
    <FieldGroup title="Công việc">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <SelectField
          label="Phòng ban"
          hint={departments.error ? loadFailed : undefined}
          value={form.departmentId}
          onChange={(departmentId) => set({ departmentId })}
          options={departmentOptions}
        />
        <TextField
          label="Chức danh"
          optional
          value={form.jobTitle}
          onChange={(jobTitle) => set({ jobTitle })}
        />
        <TextField
          label="Mã nhân viên"
          optional
          value={form.employeeCode}
          onChange={(employeeCode) => set({ employeeCode })}
        />
        <SelectField
          label="Mentor phụ trách"
          hint={
            mentors.error
              ? loadFailed
              : 'Người này chấm bài thực hành và đánh giá KPI cho nhân viên.'
          }
          value={form.managerId}
          onChange={(managerId) => set({ managerId })}
          options={mentorOptions}
        />
        <SelectField<EmploymentStatus>
          label="Tình trạng làm việc"
          hint={
            user && form.employmentStatus === 'INACTIVE'
              ? 'Người này vẫn đăng nhập được. Muốn chặn, khóa tài khoản ở cuối trang.'
              : undefined
          }
          value={form.employmentStatus}
          onChange={(employmentStatus) => set({ employmentStatus })}
          options={Object.entries(EMPLOYMENT_LABELS).map(([value, label]) => ({
            value: value as EmploymentStatus,
            label,
          }))}
        />
        <TextField
          label="Ngày vào làm"
          type="date"
          optional
          value={form.hireDate}
          onChange={(hireDate) => set({ hireDate })}
        />
        <TextField
          label="Số điện thoại"
          optional
          value={form.phone}
          onChange={(phone) => set({ phone })}
        />
      </div>
    </FieldGroup>
  );
}

/** Creating an account, or editing the one given. */
function Editor({
  user,
  onSaved,
}: {
  user?: StaffMember;
  onSaved?: (user: StaffMember) => void;
}) {
  const router = useRouter();
  const { user: actor } = useAuth();
  const saved = user ? toStaffForm(user) : EMPTY_STAFF;
  const [form, setForm] = useState(saved);
  const [attempts, setAttempts] = useState(0);
  const [busy, setBusy] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const [error, setError] = useState('');
  const formRef = useRef<HTMLFormElement>(null);

  const creating = !user;
  const readOnly = Boolean(
    user?.roleCodes.includes('ADMIN') && !actor?.roles.includes('ADMIN'),
  );
  const dirty = JSON.stringify(form) !== JSON.stringify(saved);
  useLeaveGuard(dirty && !busy, LEAVE_MESSAGE);
  const errors = attempts > 0 ? checkStaff(form, creating) : {};
  const set = useCallback((edits: Partial<StaffForm>) => {
    setForm((f) => ({ ...f, ...edits }));
    setJustSaved(false);
    setError('');
  }, []);

  useEffect(() => {
    if (attempts === 0) return;
    formRef.current
      ?.querySelector<HTMLElement>('[aria-invalid="true"]')
      ?.focus();
  }, [attempts]);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy || (user && !dirty)) return;
    if (Object.values(checkStaff(form, creating)).some(Boolean)) {
      setAttempts((n) => n + 1);
      return;
    }
    setBusy(true);
    setError('');
    try {
      const result = user
        ? await apiFetch<StaffMember>(`/users/${user.id}`, {
            method: 'PATCH',
            body: JSON.stringify(changedStaff(form, saved)),
          })
        : await apiFetch<StaffMember>('/users', {
            method: 'POST',
            body: JSON.stringify(createPayload(form)),
          });
      if (!user) {
        router.replace(`${LIST}/${result.id}?created=1`);
        return;
      }
      // Fields typed while the request ran stay as typed, over what the server now holds
      setForm((current) => ({
        ...toStaffForm(result),
        ...editedSince(current, form),
      }));
      setAttempts(0);
      setJustSaved(true);
      setBusy(false);
      onSaved?.(result);
    } catch (e) {
      setError(errorMessage(e, 'Chưa lưu được. Hãy thử lại.'));
      setBusy(false);
    }
  };

  const state = () => {
    if (busy) return 'Đang lưu';
    if (creating) return 'Tài khoản dùng được ngay sau khi tạo.';
    if (dirty) return 'Có thay đổi chưa lưu';
    return justSaved ? 'Đã lưu thay đổi' : 'Chưa có thay đổi';
  };

  return (
    <form
      ref={formRef}
      noValidate
      onSubmit={save}
      className={`rounded-2xl border border-line bg-white ${formCls}`}
    >
      <fieldset disabled={readOnly} className="min-w-0">
        <AccountFields
          form={form}
          errors={errors}
          set={set}
          creating={creating}
        />
        <RoleFields
          form={form}
          errors={errors}
          set={set}
          ownRoles={user && user.id === actor?.id ? user.roleCodes : null}
        />
        <WorkFields form={form} errors={errors} set={set} user={user} />
      </fieldset>
      {!readOnly && (
        <StickyBar error={error}>
          <p role="status" className="text-[14px] text-muted">
            {state()}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Link href={LIST} className={btnSecondary}>
              {creating || dirty ? 'Hủy' : 'Về danh sách'}
            </Link>
            <button
              type="submit"
              aria-disabled={busy || (!creating && !dirty)}
              className={`${btnPrimary} aria-disabled:cursor-default aria-disabled:opacity-50`}
            >
              {creating ? 'Tạo tài khoản' : 'Lưu thay đổi'}
            </button>
          </div>
        </StickyBar>
      )}
    </form>
  );
}

const BACK = { href: LIST, label: 'Nhân viên' };

export function NewUserForm() {
  return (
    <div className="max-w-3xl">
      <PageHeader back={BACK} title="Thêm nhân viên" />
      <Editor />
    </div>
  );
}

export function EditUserForm({ id }: { id: string }) {
  const {
    data: user,
    setData: setUser,
    error,
    reload,
  } = useResource<StaffMember>(`/users/${id}`);
  const { user: actor } = useAuth();
  const created = useSearchParams().get('created') === '1';
  const [showCreated, setShowCreated] = useState(created);

  if (!user) {
    return (
      <div className="max-w-3xl">
        <PageHeader back={BACK} title="Nhân viên" />
        <Panel flush>
          {error ? (
            <LoadError message={error} onRetry={reload} />
          ) : (
            <ListSkeleton />
          )}
        </Panel>
      </div>
    );
  }

  const adminLocked =
    user.roleCodes.includes('ADMIN') && !actor?.roles.includes('ADMIN');

  return (
    <div className="max-w-3xl space-y-5">
      <PageHeader
        back={BACK}
        title={user.fullName}
        description={<span className="break-all">{user.email}</span>}
        actions={
          !user.isActive && (
            <StatusBadge
              status="INACTIVE"
              labelOverride="Đã khóa"
              toneOverride="red"
            />
          )
        }
      />
      {showCreated && (
        <Notice tone="success" onDismiss={() => setShowCreated(false)}>
          Đã tạo tài khoản. Gửi email và mật khẩu tạm cho nhân viên.
        </Notice>
      )}
      {adminLocked && (
        <Notice tone="info">
          Chỉ Quản trị viên hệ thống mới sửa được tài khoản ADMIN.
        </Notice>
      )}
      <Editor key={user.id} user={user} onSaved={setUser} />
      {!adminLocked && (
        <AccountPanel
          user={user}
          isSelf={user.id === actor?.id}
          onChanged={reload}
        />
      )}
    </div>
  );
}
