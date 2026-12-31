'use client';

import React from 'react';
import Link from 'next/link';
import { Users } from '@phosphor-icons/react';
import { Pager } from '@/app/admin/_components/Pager';
import {
  btnSecondary,
  FilterSelect,
  linkBtn,
  SearchInput,
  tableCls,
  tableWrapCls,
  TableSkeleton,
  tdCls,
  thCls,
  theadCls,
  Toolbar,
  trCls,
} from '@/app/admin/_components/ui';
import { EmptyState, Panel } from '@/components/ui/layout';
import { LoadError } from '@/components/ui/list';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { ROLE_LABELS } from '@/lib/shared';
import { ROLE_OPTIONS, type Department, type StaffMember } from './staff';
import { PAGE_SIZE, type useStaffList } from './use-staff-list';

type StaffListState = ReturnType<typeof useStaffList>;

function Filters({
  list,
  departments,
}: {
  list: StaffListState;
  departments: Department[];
}) {
  const { filters, filter, data } = list;
  return (
    <Toolbar>
      <SearchInput
        label="Tìm nhân viên"
        value={filters.q}
        onChange={(q) => filter({ q })}
        placeholder="Tên, email, mã nhân viên"
        className="w-full sm:w-72"
      />
      <FilterSelect
        label="Lọc theo phòng ban"
        value={filters.departmentId}
        onChange={(departmentId) => filter({ departmentId })}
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
        value={filters.roleCode}
        onChange={(roleCode) => filter({ roleCode })}
      >
        <option value="">Tất cả vai trò</option>
        {ROLE_OPTIONS.map(({ value }) => (
          <option key={value} value={value}>
            {ROLE_LABELS[value]}
          </option>
        ))}
      </FilterSelect>
      <FilterSelect
        label="Lọc theo trạng thái"
        value={filters.isActive}
        onChange={(isActive) => filter({ isActive })}
      >
        <option value="">Tất cả trạng thái</option>
        <option value="true">Đang hoạt động</option>
        <option value="false">Đã khóa</option>
      </FilterSelect>
      {data && (
        <span
          role="status"
          className="ml-auto text-[14px] tabular-nums text-muted"
        >
          {data.total} người
        </span>
      )}
    </Toolbar>
  );
}

function StaffRow({ user }: { user: StaffMember }) {
  return (
    <tr className={trCls}>
      <td className={tdCls}>
        <p className="font-medium text-ink">{user.fullName}</p>
        <p className="flex flex-wrap gap-x-4 text-muted">
          <span className="break-all">{user.email}</span>
          {user.profile?.employeeCode && (
            <span>{user.profile.employeeCode}</span>
          )}
        </p>
      </td>
      <td data-label="Phòng ban" className={tdCls}>
        <div>
          <p className="text-body">
            {user.profile?.department?.name ?? 'Chưa có phòng ban'}
          </p>
          {user.profile?.jobTitle && (
            <p className="text-muted">{user.profile.jobTitle}</p>
          )}
        </div>
      </td>
      <td data-label="Vai trò" className={tdCls}>
        <ul className="flex flex-wrap gap-1 @max-md/table:justify-end">
          {user.roleCodes.map((role) => (
            <li
              key={role}
              className="rounded-md bg-subtle px-2 py-0.5 font-medium text-navy"
            >
              {ROLE_LABELS[role]}
            </li>
          ))}
        </ul>
      </td>
      <td data-label="Trạng thái" className={tdCls}>
        <StatusBadge
          status={user.isActive ? 'ACTIVE' : 'INACTIVE'}
          labelOverride={user.isActive ? 'Hoạt động' : 'Đã khóa'}
          toneOverride={user.isActive ? 'green' : 'red'}
        />
      </td>
      <td data-actions="" className={`${tdCls} text-right`}>
        <Link
          href={`/admin/users/${user.id}`}
          className={linkBtn}
          aria-label={`Sửa ${user.fullName}`}
        >
          Sửa
        </Link>
      </td>
    </tr>
  );
}

function StaffTable({ users }: { users: StaffMember[] }) {
  return (
    <div className={tableWrapCls}>
      <table className={tableCls}>
        <thead className={theadCls}>
          <tr>
            <th className={thCls}>Nhân viên</th>
            <th className={thCls}>Phòng ban</th>
            <th className={thCls}>Vai trò</th>
            <th className={thCls}>Trạng thái</th>
            <th className={`${thCls} text-right`}>
              <span className="sr-only">Thao tác</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {users.map((user) => (
            <StaffRow key={user.id} user={user} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function StaffList({
  list,
  departments,
}: {
  list: StaffListState;
  departments: Department[];
}) {
  const { data, error, loading, reload, page, setPage } = list;

  const content = () => {
    if (error) return <LoadError message={error} onRetry={reload} />;
    if (!data) return <TableSkeleton />;
    if (data.items.length === 0) {
      return (
        <EmptyState
          icon={<Users size={20} />}
          title="Không tìm thấy nhân viên"
          description="Thử từ khóa khác hoặc bỏ bớt bộ lọc."
          action={
            list.filtered && (
              <button
                type="button"
                onClick={list.clearFilters}
                className={btnSecondary}
              >
                Xóa bộ lọc
              </button>
            )
          }
        />
      );
    }
    return <StaffTable users={data.items} />;
  };

  return (
    <Panel flush>
      <Filters list={list} departments={departments} />
      <div
        aria-busy={loading}
        className={`transition-opacity duration-150 ${loading ? 'opacity-60' : ''}`}
      >
        {content()}
      </div>
      {data && !error && (
        <Pager
          page={page}
          limit={PAGE_SIZE}
          total={data.total}
          onPage={setPage}
        />
      )}
    </Panel>
  );
}
