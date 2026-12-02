'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Buildings, Plus, UploadSimple, Users } from '@phosphor-icons/react';
import { ROLE_LABELS, RoleCode } from '@lms/shared';
import { AppShell } from '@/components/layout/AppShell';
import { EmptyState, PageHeader, Panel, Tabs } from '@/components/ui/layout';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { apiFetch } from '@/lib/api';
import {
  btnPrimary,
  btnSecondary,
  Field,
  FilterSelect,
  inputCls,
  linkBtn,
  linkBtnDanger,
  Modal,
  Notice,
  SearchInput,
  tableCls,
  TableSkeleton,
  tdCls,
  thCls,
  theadCls,
  Toolbar,
  trCls,
} from '../_components/ui';
import { useConfirmDialog } from '@/components/ui/ConfirmDialog';

const ALL_ROLES: RoleCode[] = ['ADMIN', 'HR_ADMIN', 'MENTOR', 'LEARNER'];

export default function AdminUsersPage() {
  const [users, setUsers] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [q, setQ] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'users' | 'departments'>('users');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  // Create user modal
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    password: 'Password@123',
    employeeCode: '',
    departmentId: '',
    jobTitle: '',
    roleCodes: ['LEARNER'] as RoleCode[],
  });

  // Department form
  const [deptForm, setDeptForm] = useState({
    code: '',
    name: '',
    description: '',
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q) params.set('q', q);
      if (roleFilter) params.set('roleCode', roleFilter);
      if (deptFilter) params.set('departmentId', deptFilter);
      const [uRes, dRes] = await Promise.all([
        apiFetch<{ items: any[] }>(`/users?${params.toString()}`),
        apiFetch<any[]>('/departments'),
      ]);
      setUsers(uRes.items || []);
      setDepartments(dRes);
    } finally {
      setLoading(false);
    }
  }, [q, roleFilter, deptFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg('');
    setErr('');
    try {
      await apiFetch('/users', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      setShowCreate(false);
      setForm({
        fullName: '',
        email: '',
        password: 'Password@123',
        employeeCode: '',
        departmentId: '',
        jobTitle: '',
        roleCodes: ['LEARNER'],
      });
      setMsg('Đã tạo tài khoản nhân viên mới.');
      await load();
    } catch (e: any) {
      setErr(e.message || 'Không thể tạo nhân viên');
    }
  };

  const { confirm: askConfirm, prompt: askPrompt } = useConfirmDialog();
  const toggleActive = async (u: any) => {
    const ok = await askConfirm({
      title: u.isActive
        ? `Vô hiệu hóa tài khoản ${u.fullName}?`
        : `Kích hoạt lại tài khoản ${u.fullName}?`,
      message: u.isActive
        ? 'Người này sẽ không đăng nhập được nữa. Lịch sử học tập vẫn được giữ nguyên.'
        : 'Người này sẽ đăng nhập lại được bằng mật khẩu hiện có.',
      confirmLabel: u.isActive ? 'Vô hiệu hóa' : 'Kích hoạt lại',
      tone: u.isActive ? 'danger' : 'default',
    });
    if (!ok) return;
    await apiFetch(`/users/${u.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive: !u.isActive }),
    });
    load();
  };

  const handleResetPass = async (u: any) => {
    const newPassword = await askPrompt({
      title: 'Đặt lại mật khẩu',
      message: `Mật khẩu mới cho ${u.fullName}. Hãy gửi cho họ qua kênh nội bộ và nhắc đổi sau khi đăng nhập.`,
      confirmLabel: 'Đặt lại mật khẩu',
      input: {
        label: 'Mật khẩu mới',
        defaultValue: 'Password@123',
        validate: (v) =>
          v.trim().length < 8 ? 'Mật khẩu cần ít nhất 8 ký tự.' : null,
      },
    });
    if (!newPassword) return;
    await apiFetch(`/users/${u.id}/reset-password`, {
      method: 'POST',
      body: JSON.stringify({ newPassword }),
    });
    setMsg(`Đã đặt lại mật khẩu cho ${u.fullName}.`);
  };

  const handleImportCsv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('file', file);
    try {
      const res = await apiFetch<{ createdCount: number; errors: any[] }>(
        '/users/import',
        { method: 'POST', body: fd },
      );
      setMsg(
        `Import hoàn tất: tạo mới ${res.createdCount} nhân viên, ${res.errors.length} dòng lỗi.`,
      );
      load();
    } catch (err: any) {
      setErr(err.message || 'Import thất bại');
    }
  };

  const handleCreateDepartment = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/departments', {
        method: 'POST',
        body: JSON.stringify(deptForm),
      });
      setDeptForm({ code: '', name: '', description: '' });
      setMsg('Đã thêm phòng ban.');
      load();
    } catch (e: any) {
      setErr(e.message || 'Không thể thêm phòng ban');
    }
  };

  return (
    <AppShell requireAdmin>
      <PageHeader
        title="Nhân viên & phòng ban"
        description="Tài khoản, vai trò truy cập và cơ cấu phòng ban của Light Human."
        actions={
          <>
            <label className={`${btnSecondary} cursor-pointer`}>
              <UploadSimple size={15} />
              Import CSV/Excel
              <input
                type="file"
                accept=".csv,.xlsx,.xls"
                className="sr-only"
                onChange={handleImportCsv}
              />
            </label>
            <button
              type="button"
              onClick={() => setShowCreate(true)}
              className={btnPrimary}
            >
              <Plus size={15} />
              Thêm nhân viên
            </button>
          </>
        }
      >
        <Tabs
          label="Chế độ xem"
          value={tab}
          onChange={setTab}
          items={[
            { value: 'users', label: 'Nhân viên', count: users.length },
            {
              value: 'departments',
              label: 'Phòng ban',
              count: departments.length,
            },
          ]}
        />
      </PageHeader>

      <div className="space-y-5">
        {msg && (
          <Notice tone="success" onDismiss={() => setMsg('')}>
            {msg}
          </Notice>
        )}
        {err && (
          <Notice tone="danger" onDismiss={() => setErr('')}>
            {err}
          </Notice>
        )}

        {tab === 'users' ? (
          <Panel flush>
            <Toolbar>
              <SearchInput
                label="Tìm nhân viên"
                value={q}
                onChange={setQ}
                placeholder="Tìm tên, email, mã NV…"
                className="w-full sm:w-72"
              />
              <FilterSelect
                label="Lọc theo phòng ban"
                value={deptFilter}
                onChange={setDeptFilter}
              >
                <option value="">Tất cả phòng ban</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </FilterSelect>
              <FilterSelect
                label="Lọc theo vai trò"
                value={roleFilter}
                onChange={setRoleFilter}
              >
                <option value="">Tất cả vai trò</option>
                {ALL_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {ROLE_LABELS[r]}
                  </option>
                ))}
              </FilterSelect>
              <span className="type-figure ml-auto text-[12px] text-muted">
                {users.length} kết quả
              </span>
            </Toolbar>

            {loading ? (
              <TableSkeleton />
            ) : users.length === 0 ? (
              <EmptyState
                icon={<Users size={20} />}
                title="Không tìm thấy nhân viên"
                description="Thử đổi từ khóa hoặc bộ lọc."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className={tableCls}>
                  <thead className={theadCls}>
                    <tr>
                      <th className={thCls}>Nhân viên</th>
                      <th className={thCls}>Phòng ban / Chức danh</th>
                      <th className={thCls}>Vai trò</th>
                      <th className={thCls}>Trạng thái</th>
                      <th className={`${thCls} text-right`}>Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {users.map((u) => (
                      <tr key={u.id} className={trCls}>
                        <td className={tdCls}>
                          <p className="font-medium text-ink">{u.fullName}</p>
                          <p className="text-[12px] text-muted">
                            {u.email}
                            {u.profile?.employeeCode && (
                              <span className="font-mono">
                                {' '}
                                · {u.profile.employeeCode}
                              </span>
                            )}
                          </p>
                        </td>
                        <td className={tdCls}>
                          <p className="text-body">
                            {u.profile?.department?.name || '—'}
                          </p>
                          <p className="text-[12px] text-muted">
                            {u.profile?.jobTitle || ''}
                          </p>
                        </td>
                        <td className={tdCls}>
                          <div className="flex flex-wrap gap-1">
                            {(u.roleCodes || []).map((rc: RoleCode) => (
                              <span
                                key={rc}
                                className="rounded-md bg-subtle px-2 py-0.5 text-[11px] font-medium text-navy"
                              >
                                {ROLE_LABELS[rc] || rc}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className={tdCls}>
                          <StatusBadge
                            status={u.isActive ? 'ACTIVE' : 'INACTIVE'}
                            labelOverride={u.isActive ? 'Hoạt động' : 'Đã khóa'}
                            toneOverride={u.isActive ? 'green' : 'red'}
                          />
                        </td>
                        <td className={`${tdCls} whitespace-nowrap text-right`}>
                          <button
                            type="button"
                            onClick={() => handleResetPass(u)}
                            className={linkBtn}
                          >
                            Đặt lại MK
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleActive(u)}
                            className={linkBtnDanger}
                          >
                            {u.isActive ? 'Khóa' : 'Mở khóa'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
        ) : (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <Panel title="Danh sách phòng ban" className="lg:col-span-8" flush>
              {departments.length === 0 ? (
                <EmptyState
                  icon={<Buildings size={20} />}
                  title="Chưa có phòng ban"
                  description="Thêm phòng ban đầu tiên ở khung bên cạnh."
                />
              ) : (
                <ul className="divide-y divide-line">
                  {departments.map((d) => (
                    <li
                      key={d.id}
                      className="flex items-center justify-between gap-4 px-5 py-3 transition-colors hover:bg-wash"
                    >
                      <div className="min-w-0">
                        <p className="text-[13px] font-semibold text-ink">
                          {d.name}
                          <span className="ml-2 font-mono text-[11px] font-normal text-gold-deep">
                            {d.code}
                          </span>
                        </p>
                        {d.description && (
                          <p className="mt-0.5 truncate text-[12px] text-muted">
                            {d.description}
                          </p>
                        )}
                      </div>
                      <span className="shrink-0 text-[12px] text-muted">
                        <span className="type-figure font-semibold text-ink">
                          {d._count?.employees || 0}
                        </span>{' '}
                        nhân sự
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>

            <Panel
              title="Thêm phòng ban"
              className="lg:col-span-4 lg:self-start"
            >
              <form onSubmit={handleCreateDepartment} className="space-y-3">
                <Field label="Mã phòng ban">
                  <input
                    type="text"
                    required
                    value={deptForm.code}
                    onChange={(e) =>
                      setDeptForm({ ...deptForm, code: e.target.value })
                    }
                    placeholder="VD: SALES"
                    className={`${inputCls} font-mono`}
                  />
                </Field>
                <Field label="Tên phòng ban">
                  <input
                    type="text"
                    required
                    value={deptForm.name}
                    onChange={(e) =>
                      setDeptForm({ ...deptForm, name: e.target.value })
                    }
                    className={inputCls}
                  />
                </Field>
                <Field label="Mô tả">
                  <textarea
                    rows={2}
                    value={deptForm.description}
                    onChange={(e) =>
                      setDeptForm({ ...deptForm, description: e.target.value })
                    }
                    className={inputCls}
                  />
                </Field>
                <button type="submit" className={`${btnPrimary} w-full`}>
                  Lưu phòng ban
                </button>
              </form>
            </Panel>
          </div>
        )}
      </div>

      {showCreate && (
        <Modal
          title="Thêm nhân viên"
          description="Tạo tài khoản đăng nhập LMS cho nhân viên mới."
          onClose={() => setShowCreate(false)}
          onSubmit={handleCreateUser}
          footer={
            <>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className={btnSecondary}
              >
                Hủy
              </button>
              <button type="submit" className={btnPrimary}>
                Lưu tài khoản
              </button>
            </>
          }
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Họ và tên *">
              <input
                type="text"
                required
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                className={inputCls}
              />
            </Field>
            <Field label="Email *">
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className={inputCls}
              />
            </Field>
            <Field label="Mật khẩu *">
              <input
                type="password"
                required
                minLength={6}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className={inputCls}
              />
            </Field>
            <Field label="Mã nhân viên">
              <input
                type="text"
                value={form.employeeCode}
                onChange={(e) =>
                  setForm({ ...form, employeeCode: e.target.value })
                }
                className={`${inputCls} font-mono`}
              />
            </Field>
            <Field label="Phòng ban">
              <select
                value={form.departmentId}
                onChange={(e) =>
                  setForm({ ...form, departmentId: e.target.value })
                }
                className={inputCls}
              >
                <option value="">Chọn phòng ban</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Chức danh">
              <input
                type="text"
                value={form.jobTitle}
                onChange={(e) => setForm({ ...form, jobTitle: e.target.value })}
                className={inputCls}
              />
            </Field>
          </div>

          <fieldset className="mt-4">
            <legend className="mb-1.5 text-[12px] font-medium text-muted">
              Vai trò (có thể chọn nhiều)
            </legend>
            <div className="flex flex-wrap gap-2">
              {ALL_ROLES.map((r) => {
                const checked = form.roleCodes.includes(r);
                return (
                  <label
                    key={r}
                    className={`flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-[13px] transition-colors ${
                      checked
                        ? 'border-navy bg-subtle text-ink'
                        : 'border-line text-body hover:bg-wash'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => {
                        const exists = form.roleCodes.includes(r);
                        const next = exists
                          ? form.roleCodes.filter((x) => x !== r)
                          : [...form.roleCodes, r];
                        if (next.length > 0)
                          setForm({ ...form, roleCodes: next });
                      }}
                      className="accent-navy"
                    />
                    {ROLE_LABELS[r]}
                  </label>
                );
              })}
            </div>
          </fieldset>
        </Modal>
      )}
    </AppShell>
  );
}
