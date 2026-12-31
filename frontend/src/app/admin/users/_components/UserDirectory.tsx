'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { Plus, UploadSimple } from '@phosphor-icons/react';
import { btnPrimary, btnSecondary, Notice } from '@/app/admin/_components/ui';
import { useNotice } from '@/app/admin/_components/use-notice';
import { useResource } from '@/app/admin/_components/use-resource';
import { useConfirmDialog } from '@/components/ui/ConfirmDialog';
import { PageHeader, Tabs } from '@/components/ui/layout';
import { apiFetch, errorMessage } from '@/lib/api';
import { AccountRequestTable, type AccountRequest } from './AccountRequests';
import { DepartmentDialog, DepartmentTable } from './Departments';
import { ImportDialog } from './ImportDialog';
import type { Department } from './staff';
import { StaffList } from './StaffList';
import { useStaffList } from './use-staff-list';

type View = 'staff' | 'departments' | 'requests';
type Dialog = { kind: 'import' } | { kind: 'department'; of?: Department };

export function UserDirectory() {
  const pathname = usePathname();
  const tab = useSearchParams().get('tab');
  const view: View =
    tab === 'departments' || tab === 'requests' ? tab : 'staff';
  const staff = useStaffList();
  const departments = useResource<Department[]>('/departments');
  const requests = useResource<AccountRequest[]>('/account-requests');
  const [reviewingId, setReviewingId] = useState('');
  const { notice, notify, clearNotice } = useNotice();
  const { confirm } = useConfirmDialog();
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const close = () => setDialog(null);

  const show = (next: View) =>
    window.history.replaceState(
      null,
      '',
      next === 'staff' ? pathname : `?tab=${next}`,
    );

  const review = async (
    request: AccountRequest,
    decision: 'approve' | 'reject',
  ) => {
    const approving = decision === 'approve';
    const ok = await confirm(
      approving
        ? {
            title: `Duyệt tài khoản của ${request.fullName}?`,
            message: `${request.email} sẽ đăng nhập được với vai trò Học viên. Hãy chắc đây đúng là người của công ty.`,
            confirmLabel: 'Duyệt tài khoản',
          }
        : {
            title: `Từ chối yêu cầu của ${request.fullName}?`,
            message: `${request.email} sẽ không được tạo tài khoản.`,
            confirmLabel: 'Từ chối',
            tone: 'danger',
          },
    );
    if (!ok) return;
    setReviewingId(request.id);
    try {
      await apiFetch(`/account-requests/${request.id}/${decision}`, {
        method: 'POST',
      });
      notify(
        approving
          ? 'Đã duyệt. Tài khoản đã có trong tab Nhân viên.'
          : 'Đã từ chối yêu cầu.',
      );
      if (approving) staff.reload();
    } catch (e) {
      notify(errorMessage(e, 'Chưa xử lý được yêu cầu.'), 'danger');
    } finally {
      // Someone else may have handled it first, so read the list again either way
      await requests.reload();
      setReviewingId('');
    }
  };

  const remove = async (department: Department) => {
    const ok = await confirm({
      title: `Xóa phòng ban ${department.name}?`,
      message: 'Phòng ban này hiện không có ai.',
      confirmLabel: 'Xóa phòng ban',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await apiFetch(`/departments/${department.id}`, { method: 'DELETE' });
      notify('Đã xóa phòng ban.');
      departments.reload();
    } catch (e) {
      notify(errorMessage(e, 'Chưa xóa được phòng ban.'), 'danger');
    }
  };

  const actions =
    view === 'requests' ? null : view === 'staff' ? (
      <>
        <button
          type="button"
          onClick={() => setDialog({ kind: 'import' })}
          className={btnSecondary}
        >
          <UploadSimple size={16} />
          Nhập từ file
        </button>
        <Link href="/admin/users/new" className={btnPrimary}>
          <Plus size={16} />
          Thêm nhân viên
        </Link>
      </>
    ) : (
      <button
        type="button"
        onClick={() => setDialog({ kind: 'department' })}
        className={btnPrimary}
      >
        <Plus size={16} />
        Thêm phòng ban
      </button>
    );

  return (
    <>
      <PageHeader
        title="Nhân viên & phòng ban"
        description="Tài khoản đăng nhập, vai trò và phòng ban."
        actions={actions}
      >
        <Tabs
          label="Chế độ xem"
          value={view}
          onChange={show}
          items={[
            { value: 'staff', label: 'Nhân viên' },
            { value: 'departments', label: 'Phòng ban' },
            {
              value: 'requests',
              label: 'Chờ duyệt',
              count: requests.data?.length || undefined,
            },
          ]}
        />
      </PageHeader>

      <div className="space-y-5">
        {notice && (
          <Notice tone={notice.tone} onDismiss={clearNotice}>
            {notice.text}
          </Notice>
        )}
        {view === 'staff' ? (
          <StaffList list={staff} departments={departments.data ?? []} />
        ) : view === 'requests' ? (
          <AccountRequestTable
            requests={requests.data}
            error={requests.error}
            onRetry={requests.reload}
            busyId={reviewingId}
            onReview={review}
          />
        ) : (
          <DepartmentTable
            departments={departments.data}
            error={departments.error}
            onRetry={departments.reload}
            onEdit={(of) => setDialog({ kind: 'department', of })}
            onDelete={remove}
          />
        )}
      </div>

      {dialog?.kind === 'import' && (
        <ImportDialog
          onClose={close}
          onImported={() => {
            staff.reload();
            departments.reload();
          }}
        />
      )}
      {dialog?.kind === 'department' && (
        <DepartmentDialog
          department={dialog.of}
          onClose={close}
          onSaved={(message) => {
            close();
            notify(message);
            departments.reload();
          }}
        />
      )}
    </>
  );
}
