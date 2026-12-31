'use client';

import React, { useState } from 'react';
import { Buildings } from '@phosphor-icons/react';
import { TextArea, TextField } from '@/app/admin/_components/fields';
import {
  btnPrimary,
  btnSecondary,
  linkBtn,
  linkBtnDanger,
  Modal,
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
import { apiFetch, errorMessage } from '@/lib/api';
import type { Department } from './staff';

export function DepartmentTable({
  departments,
  error,
  onRetry,
  onEdit,
  onDelete,
}: {
  departments: Department[] | null;
  error: string;
  onRetry: () => void;
  onEdit: (department: Department) => void;
  onDelete: (department: Department) => void;
}) {
  const content = () => {
    if (error) return <LoadError message={error} onRetry={onRetry} />;
    if (!departments) return <TableSkeleton />;
    if (departments.length === 0) {
      return (
        <EmptyState
          icon={<Buildings size={20} />}
          title="Chưa có phòng ban"
          description="Thêm phòng ban để xếp nhân viên và lọc báo cáo."
        />
      );
    }
    return (
      <div className={tableWrapCls}>
        <table className={tableCls}>
          <thead className={theadCls}>
            <tr>
              <th className={thCls}>Phòng ban</th>
              <th className={thCls}>Mã</th>
              <th className={thCls}>Số người</th>
              <th className={`${thCls} text-right`}>
                <span className="sr-only">Thao tác</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {departments.map((d) => (
              <tr key={d.id} className={trCls}>
                <td className={tdCls}>
                  <p className="font-medium text-ink">{d.name}</p>
                  {d.description && (
                    <p className="text-muted">{d.description}</p>
                  )}
                </td>
                <td data-label="Mã" className={tdCls}>
                  <span className="break-all">{d.code}</span>
                </td>
                <td data-label="Số người" className={`${tdCls} tabular-nums`}>
                  <span>{d._count.employees}</span>
                </td>
                <td
                  data-actions=""
                  className={`${tdCls} whitespace-nowrap text-right`}
                >
                  <button
                    type="button"
                    onClick={() => onEdit(d)}
                    className={linkBtn}
                  >
                    Sửa
                  </button>
                  {/* Deleting a department in use would silently unassign its people */}
                  {d._count.employees === 0 && (
                    <button
                      type="button"
                      onClick={() => onDelete(d)}
                      className={linkBtnDanger}
                    >
                      Xóa
                    </button>
                  )}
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

/** Adding a department, or renaming the one given. Its code is fixed once created. */
export function DepartmentDialog({
  department,
  onClose,
  onSaved,
}: {
  department?: Department;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [code, setCode] = useState('');
  const [name, setName] = useState(department?.name ?? '');
  const [description, setDescription] = useState(department?.description ?? '');
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const codeError =
    tried && !department && !code.trim() ? 'Nhập mã phòng ban.' : '';
  const nameError = tried && !name.trim() ? 'Nhập tên phòng ban.' : '';

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setTried(true);
    if (!name.trim() || (!department && !code.trim())) return;
    setBusy(true);
    setError('');
    try {
      await apiFetch(
        department ? `/departments/${department.id}` : '/departments',
        {
          method: department ? 'PATCH' : 'POST',
          body: JSON.stringify(
            department ? { name, description } : { code, name, description },
          ),
        },
      );
      onSaved(department ? 'Đã lưu phòng ban.' : 'Đã thêm phòng ban.');
    } catch (e) {
      setError(errorMessage(e, 'Chưa lưu được phòng ban. Hãy thử lại.'));
      setBusy(false);
    }
  };

  return (
    <Modal
      title={department ? 'Sửa phòng ban' : 'Thêm phòng ban'}
      description={department && `Mã ${department.code}, không đổi được.`}
      onClose={onClose}
      onSubmit={save}
      footer={
        <>
          <button type="button" onClick={onClose} className={btnSecondary}>
            Hủy
          </button>
          <button type="submit" disabled={busy} className={btnPrimary}>
            {department ? 'Lưu thay đổi' : 'Thêm phòng ban'}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        {!department && (
          <TextField
            label="Mã phòng ban"
            placeholder="SALES"
            value={code}
            onChange={setCode}
            error={codeError}
          />
        )}
        <TextField
          label="Tên phòng ban"
          value={name}
          onChange={setName}
          error={nameError}
        />
        <TextArea
          label="Mô tả"
          optional
          rows={2}
          value={description}
          onChange={setDescription}
        />
        {error && (
          <p role="alert" className="text-[14px] font-medium text-danger">
            {error}
          </p>
        )}
      </div>
    </Modal>
  );
}
