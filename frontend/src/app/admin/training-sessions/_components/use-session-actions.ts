'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { AdminNotice } from '@/app/admin/_components/use-notice';
import { useConfirmDialog } from '@/components/ui/ConfirmDialog';
import { apiDownloadFile, apiFetch, errorMessage } from '@/lib/api';
import { daysFromToday } from '@/lib/dates';
import { countByStatus, type SessionDetail } from './session';

/** Who is told, and what cannot be undone, when a class is cancelled. */
function cancelWarning({ registrations }: SessionDetail): string {
  const told =
    countByStatus(registrations, 'CONFIRMED') +
    countByStatus(registrations, 'PENDING');
  const waiting = countByStatus(registrations, 'WAITLISTED');
  return [
    told > 0
      ? `${told} người đã đăng ký hoặc đang chờ duyệt sẽ nhận thông báo.`
      : 'Chưa có ai đăng ký.',
    waiting > 0 ? 'Người trong danh sách chờ không nhận thông báo.' : '',
    'Lớp đã hủy không mở lại được, chỉ nhân bản thành lớp mới.',
  ]
    .filter(Boolean)
    .join(' ');
}

/** The buttons of a class page: open, cancel, copy and export. */
export function useSessionActions(
  session: SessionDetail,
  reload: () => Promise<void>,
  notify: (text: string, tone?: AdminNotice['tone']) => void,
) {
  const { confirm } = useConfirmDialog();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const path = `/training-sessions/${session.id}`;

  const run = async (task: () => Promise<void>, failed: string) => {
    setBusy(true);
    try {
      await task();
    } catch (e) {
      notify(errorMessage(e, failed), 'danger');
    } finally {
      setBusy(false);
    }
  };

  const setStatus = (status: 'OPEN' | 'CANCELLED', done: string) =>
    run(async () => {
      await apiFetch(path, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      await reload();
      notify(done);
      window.scrollTo({ top: 0 });
    }, 'Chưa đổi được trạng thái lớp. Hãy thử lại.');

  const open = async () => {
    if (daysFromToday(session.sessionDate) < 0) {
      notify('Ngày học đã qua. Sửa ngày trước khi mở đăng ký.', 'danger');
      return;
    }
    const ok = await confirm({
      title: 'Mở đăng ký?',
      message: 'Mọi nhân viên sẽ nhận thông báo về lớp mới.',
      confirmLabel: 'Mở đăng ký',
    });
    if (ok) await setStatus('OPEN', 'Đã mở đăng ký.');
  };

  const cancel = async () => {
    const ok = await confirm({
      title: 'Hủy lớp này?',
      message: cancelWarning(session),
      confirmLabel: 'Hủy lớp',
      cancelLabel: 'Giữ lớp',
      tone: 'danger',
    });
    if (ok) await setStatus('CANCELLED', 'Đã hủy lớp.');
  };

  /** The copy keeps the old date, so it opens on its edit form. */
  const clone = () =>
    run(async () => {
      const copy = await apiFetch<{ id: string }>(`${path}/clone`, {
        method: 'POST',
      });
      router.push(`/admin/training-sessions/${copy.id}/edit`);
    }, 'Chưa nhân bản được lớp. Hãy thử lại.');

  const exportList = () =>
    run(
      () =>
        apiDownloadFile(`${path}/export`, `lop-training-${session.id}.xlsx`),
      'Chưa tải được file Excel. Hãy thử lại.',
    );

  return { busy, open, cancel, clone, exportList };
}
