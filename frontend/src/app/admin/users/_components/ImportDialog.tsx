'use client';

import React, { useState } from 'react';
import { FormField } from '@/app/admin/_components/fields';
import {
  btnPrimary,
  btnSecondary,
  inputCls,
  Modal,
  Notice,
} from '@/app/admin/_components/ui';
import { apiFetch, errorMessage } from '@/lib/api';

interface ImportResult {
  createdCount: number;
  errors: { row: number; email?: string; reason: string }[];
}

const COLUMNS = [
  { name: 'email', note: 'Bắt buộc.' },
  { name: 'Họ tên', note: 'Bắt buộc. Cột fullName cũng được.' },
  {
    name: 'password',
    note: 'Để trống thì dùng Human@2026. Nếu nhập: 8 đến 12 ký tự, có số và ký tự đặc biệt.',
  },
  { name: 'departmentCode', note: 'Mã phòng ban. Sai mã thì để trống.' },
  { name: 'employeeCode', note: 'Mã nhân viên, không trùng.' },
  { name: 'jobTitle', note: 'Chức danh.' },
];

function Columns() {
  return (
    <div>
      <p className="mb-2 text-[14px] text-muted">
        Hàng đầu của sheet đầu tiên là tên cột. Mọi người trong file được tạo
        với vai trò Học viên.
      </p>
      <dl className="divide-y divide-line rounded-xl border border-line text-[14px]">
        {COLUMNS.map(({ name, note }) => (
          <div
            key={name}
            className="grid grid-cols-1 gap-x-4 px-3.5 py-2 sm:grid-cols-[9rem_minmax(0,1fr)]"
          >
            <dt className="font-medium text-ink">{name}</dt>
            <dd className="text-muted">{note}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function Result({ result }: { result: ImportResult }) {
  return (
    <div className="space-y-4">
      <Notice tone={result.createdCount ? 'success' : 'info'}>
        Đã tạo {result.createdCount} tài khoản
        {result.errors.length > 0 &&
          `, bỏ qua ${result.errors.length} dòng lỗi`}
        .
      </Notice>
      {result.errors.length > 0 && (
        <ul className="divide-y divide-line rounded-xl border border-line text-[14px]">
          {result.errors.map((e) => (
            <li key={e.row} className="px-3.5 py-2">
              <p className="font-medium text-ink">
                Dòng {e.row}: {e.reason}
              </p>
              {e.email && <p className="break-all text-muted">{e.email}</p>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function ImportDialog({
  onClose,
  onImported,
}: {
  onClose: () => void;
  onImported: () => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const upload = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy || result) return;
    if (!file) {
      setError('Chọn một file CSV hoặc Excel.');
      return;
    }
    setBusy(true);
    setError('');
    const body = new FormData();
    body.append('file', file);
    try {
      const done = await apiFetch<ImportResult>('/users/import', {
        method: 'POST',
        body,
      });
      setResult(done);
      if (done.createdCount > 0) onImported();
    } catch (e) {
      setError(
        errorMessage(e, 'Chưa nhập được file. Kiểm tra lại rồi thử lần nữa.'),
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      title="Nhập nhân viên từ file"
      onClose={onClose}
      onSubmit={upload}
      footer={
        <>
          <button type="button" onClick={onClose} className={btnSecondary}>
            {result ? 'Đóng' : 'Hủy'}
          </button>
          {!result && (
            <button type="submit" disabled={busy} className={btnPrimary}>
              {busy ? 'Đang nhập' : 'Nhập file'}
            </button>
          )}
        </>
      }
    >
      {result ? (
        <Result result={result} />
      ) : (
        <div className="space-y-4">
          <FormField label="File CSV hoặc Excel" error={error}>
            {(control) => (
              <input
                {...control}
                type="file"
                accept=".csv,.xlsx,.xls"
                onChange={(e) => {
                  setFile(e.target.files?.[0] ?? null);
                  setError('');
                }}
                className={inputCls}
              />
            )}
          </FormField>
          <Columns />
        </div>
      )}
    </Modal>
  );
}
