'use client';

import React from 'react';
import { UserCirclePlus } from '@phosphor-icons/react';
import {
  linkBtn,
  linkBtnDanger,
  tableCls,
  tableWrapCls,
  TableSkeleton,
  tdCls,
  thCls,
  theadCls,
  trCls,
} from '@/app/admin/_components/ui';
import { EmptyState, Panel } from '@/components/ui/layout';
import { LoadError } from '@/components/ui/list';
import { formatDate } from '@/lib/dates';

export interface AccountRequest {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  dateOfBirth: string;
  gender: 'MALE' | 'FEMALE';
  createdAt: string;
}

/** Sign-ups waiting for a decision, oldest first. */
export function AccountRequestTable({
  requests,
  error,
  onRetry,
  busyId,
  onReview,
}: {
  requests: AccountRequest[] | null;
  error: string;
  onRetry: () => void;
  /** the request being approved or rejected right now */
  busyId: string;
  onReview: (request: AccountRequest, decision: 'approve' | 'reject') => void;
}) {
  const content = () => {
    if (error) return <LoadError message={error} onRetry={onRetry} />;
    if (!requests) return <TableSkeleton />;
    if (requests.length === 0) {
      return (
        <EmptyState
          icon={<UserCirclePlus size={20} />}
          title="Không có yêu cầu nào đang chờ"
          description="Người đăng ký ở trang Đăng ký sẽ hiện ở đây để bạn duyệt."
        />
      );
    }
    return (
      <div className={tableWrapCls}>
        <table className={tableCls}>
          <thead className={theadCls}>
            <tr>
              <th className={thCls}>Người đăng ký</th>
              <th className={thCls}>Điện thoại</th>
              <th className={thCls}>Ngày sinh</th>
              <th className={thCls}>Giới tính</th>
              <th className={thCls}>Gửi ngày</th>
              <th className={`${thCls} text-right`}>
                <span className="sr-only">Thao tác</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {requests.map((r) => (
              <tr key={r.id} className={trCls}>
                <td className={tdCls}>
                  <p className="font-medium text-ink">{r.fullName}</p>
                  <p className="break-all text-muted">{r.email}</p>
                </td>
                <td data-label="Điện thoại" className={tdCls}>
                  <span>{r.phone || 'Chưa nhập'}</span>
                </td>
                <td data-label="Ngày sinh" className={`${tdCls} tabular-nums`}>
                  <span>{formatDate(r.dateOfBirth)}</span>
                </td>
                <td data-label="Giới tính" className={tdCls}>
                  <span>{r.gender === 'FEMALE' ? 'Nữ' : 'Nam'}</span>
                </td>
                <td data-label="Gửi ngày" className={`${tdCls} tabular-nums`}>
                  <span>{formatDate(r.createdAt)}</span>
                </td>
                <td
                  data-actions=""
                  className={`${tdCls} whitespace-nowrap text-right`}
                >
                  <button
                    type="button"
                    disabled={busyId === r.id}
                    onClick={() => onReview(r, 'approve')}
                    className={linkBtn}
                  >
                    Duyệt
                  </button>
                  <button
                    type="button"
                    disabled={busyId === r.id}
                    onClick={() => onReview(r, 'reject')}
                    className={linkBtnDanger}
                  >
                    Từ chối
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  };

  return <Panel flush>{content()}</Panel>;
}
