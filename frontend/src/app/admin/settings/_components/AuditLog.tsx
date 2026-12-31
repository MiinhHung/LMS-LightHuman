'use client';

import React, { useState } from 'react';
import { ClockCounterClockwise } from '@phosphor-icons/react';
import { Pager } from '@/app/admin/_components/Pager';
import {
  tableCls,
  tableWrapCls,
  TableSkeleton,
  tdCls,
  thCls,
  theadCls,
  trCls,
} from '@/app/admin/_components/ui';
import { useResource } from '@/app/admin/_components/use-resource';
import { EmptyState, Panel } from '@/components/ui/layout';
import { LoadError } from '@/components/ui/list';
import { ACTION_LABELS, ENTITY_LABELS } from './audit';

const PAGE_SIZE = 20;

interface LogRow {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  actor: { fullName: string } | null;
}

/** The raw record, kept out of the way until somebody needs it. */
function Details({ log }: { log: LogRow }) {
  const record = {
    ...(log.entityId && { id: log.entityId }),
    ...log.metadata,
  };
  if (Object.keys(record).length === 0) {
    return <span className="text-muted">Không có</span>;
  }
  return (
    <details className="min-w-0">
      <summary className="cursor-pointer py-1 font-medium text-navy">
        Xem chi tiết
      </summary>
      <pre className="mt-1 max-w-sm whitespace-pre-wrap break-all rounded-lg bg-wash p-3 text-left font-sans text-[14px] text-body">
        {JSON.stringify(record, null, 2)}
      </pre>
    </details>
  );
}

function LogTable({ logs }: { logs: LogRow[] }) {
  return (
    <div className={tableWrapCls}>
      <table className={tableCls}>
        <thead className={theadCls}>
          <tr>
            <th className={thCls}>Thời gian</th>
            <th className={thCls}>Người thực hiện</th>
            <th className={thCls}>Việc đã làm</th>
            <th className={thCls}>Đối tượng</th>
            <th className={thCls}>Chi tiết</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {logs.map((log) => (
            <tr key={log.id} className={trCls}>
              <td className={`${tdCls} whitespace-nowrap tabular-nums`}>
                <span className="text-muted">
                  {new Date(log.createdAt).toLocaleString('vi-VN')}
                </span>
              </td>
              <td data-label="Người thực hiện" className={tdCls}>
                <span className="text-ink">
                  {log.actor?.fullName ?? 'Chưa đăng nhập'}
                </span>
              </td>
              <td data-label="Việc đã làm" className={tdCls}>
                <span className="font-medium text-ink">
                  {ACTION_LABELS[log.action] ?? log.action}
                </span>
              </td>
              <td data-label="Đối tượng" className={tdCls}>
                <span className="text-body">
                  {ENTITY_LABELS[log.entityType] ?? log.entityType}
                </span>
              </td>
              <td data-label="Chi tiết" className={tdCls}>
                <Details log={log} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function AuditLog() {
  const [page, setPage] = useState(1);
  const { data, error, loading, reload } = useResource<{
    items: LogRow[];
    total: number;
  }>(`/audit-logs?page=${page}&limit=${PAGE_SIZE}`);

  const content = () => {
    if (error) return <LoadError message={error} onRetry={reload} />;
    if (!data) return <TableSkeleton rows={6} />;
    if (data.items.length === 0) {
      return (
        <EmptyState
          icon={<ClockCounterClockwise size={20} />}
          title="Chưa có thao tác nào được ghi lại"
        />
      );
    }
    return <LogTable logs={data.items} />;
  };

  return (
    <Panel flush>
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
