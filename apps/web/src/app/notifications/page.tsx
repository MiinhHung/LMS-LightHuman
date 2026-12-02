'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Bell, Check } from '@phosphor-icons/react';
import { AppShell } from '@/components/layout/AppShell';
import { EmptyState, PageHeader, Panel, Tabs } from '@/components/ui/layout';
import { apiFetch } from '@/lib/api';

type Filter = 'all' | 'unread';

export default function NotificationsPage() {
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<Filter>('all');

  const load = () => {
    setLoading(true);
    apiFetch<{ items: any[] }>('/notifications')
      .then((res) => setItems(res.items || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const markRead = async (id: string) => {
    await apiFetch(`/notifications/${id}/read`, { method: 'PATCH' });
    load();
  };

  const markAllRead = async () => {
    await apiFetch('/notifications/read-all', { method: 'PATCH' });
    load();
  };

  const unread = items.filter((n) => !n.isRead).length;
  const visible = filter === 'unread' ? items.filter((n) => !n.isRead) : items;

  return (
    <AppShell>
      <div className="mx-auto max-w-3xl">
        <PageHeader
          title="Thông báo"
          description="Cập nhật về khóa học, lớp đào tạo, bài kiểm tra và kết quả chấm."
          actions={
            <button
              type="button"
              onClick={markAllRead}
              disabled={unread === 0}
              className="btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-[13px]"
            >
              <Check size={14} />
              Đánh dấu tất cả đã đọc
            </button>
          }
        >
          <Tabs
            label="Lọc thông báo"
            value={filter}
            onChange={setFilter}
            items={[
              { value: 'all', label: 'Tất cả', count: items.length },
              { value: 'unread', label: 'Chưa đọc', count: unread },
            ]}
          />
        </PageHeader>

        <Panel flush>
          {loading && items.length === 0 ? (
            <div className="space-y-3 p-5">
              {[0, 1, 2].map((n) => (
                <div
                  key={n}
                  className="h-14 animate-pulse rounded-xl bg-subtle"
                />
              ))}
            </div>
          ) : visible.length === 0 ? (
            <EmptyState
              icon={<Bell size={20} />}
              title={
                filter === 'unread'
                  ? 'Bạn đã đọc hết thông báo'
                  : 'Bạn chưa có thông báo nào'
              }
              description={
                filter === 'unread'
                  ? 'Thông báo mới sẽ hiện ở đây.'
                  : 'Khi có lớp mới, bài cần làm hay kết quả chấm, bạn sẽ nhận được ở đây.'
              }
              action={
                filter === 'unread' ? (
                  <button
                    type="button"
                    onClick={() => setFilter('all')}
                    className="btn-secondary px-4 py-2 text-sm"
                  >
                    Xem tất cả
                  </button>
                ) : (
                  <Link
                    href="/dashboard"
                    className="btn-secondary px-4 py-2 text-sm"
                  >
                    Về trang chủ
                  </Link>
                )
              }
            />
          ) : (
            <ul className="divide-y divide-line">
              {visible.map((n) => (
                <li
                  key={n.id}
                  className={`flex items-start gap-3 px-5 py-3.5 ${
                    n.isRead ? '' : 'bg-wash'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                      n.isRead ? 'bg-line-strong' : 'bg-amber'
                    }`}
                  />
                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-[14px] leading-snug ${
                        n.isRead ? 'text-body' : 'font-semibold text-ink'
                      }`}
                    >
                      {!n.isRead && <span className="sr-only">Chưa đọc: </span>}
                      {n.title}
                    </p>
                    <p className="mt-0.5 text-[13px] text-muted">{n.message}</p>
                    <p className="mt-1 font-mono text-[11px] text-muted">
                      {new Date(n.createdAt).toLocaleString('vi-VN')}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    {!n.isRead && (
                      <button
                        type="button"
                        onClick={() => markRead(n.id)}
                        className="rounded-full px-2.5 py-1 text-[12px] font-medium text-muted hover:bg-subtle hover:text-ink"
                      >
                        Đã đọc
                      </button>
                    )}
                    {n.linkUrl && (
                      <Link
                        href={n.linkUrl}
                        onClick={() => !n.isRead && markRead(n.id)}
                        className="btn-secondary inline-flex items-center gap-1 px-3 py-1 text-[12px]"
                      >
                        Mở
                        <ArrowRight size={12} />
                      </Link>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </AppShell>
  );
}
