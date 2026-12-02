'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Clock,
  Compass,
  FilePdf,
  SealCheck,
  VideoCamera,
} from '@phosphor-icons/react';
import { AppShell } from '@/components/layout/AppShell';
import { EmptyState, PageHeader, Panel } from '@/components/ui/layout';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { apiFetch } from '@/lib/api';

const STEPS = [
  {
    icon: <VideoCamera size={16} />,
    title: 'Xem video và đọc tài liệu',
    text: 'Học lần lượt từng phần theo thứ tự trong lộ trình.',
  },
  {
    icon: <FilePdf size={16} />,
    title: 'Xác nhận đã đọc PDF',
    text: 'Mở tài liệu, đọc hết rồi bấm xác nhận để ghi nhận tiến độ.',
  },
  {
    icon: <SealCheck size={16} />,
    title: 'Làm bài kiểm tra',
    text: 'Vượt qua bài kiểm tra cuối để chốt tiến độ hội nhập.',
  },
];

export default function OnboardingPage() {
  const [courses, setCourses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<any[]>('/courses?programType=ONBOARDING')
      .then(setCourses)
      .finally(() => setLoading(false));
  }, []);

  return (
    <AppShell>
      <PageHeader
        title="Hội nhập văn hóa"
        description="Tìm hiểu Light Human: văn hóa làm việc, định hướng và quy định nội bộ."
      />

      <div className="grid gap-5 lg:grid-cols-12">
        <Panel title="Chương trình được giao" className="lg:col-span-8" flush>
          {loading ? (
            <div className="space-y-3 p-5">
              {[0, 1].map((n) => (
                <div
                  key={n}
                  className="h-16 animate-pulse rounded-xl bg-subtle"
                />
              ))}
            </div>
          ) : courses.length === 0 ? (
            <EmptyState
              icon={<Compass size={20} />}
              title="Chưa có chương trình hội nhập"
              description="HR sẽ giao chương trình khi bạn bắt đầu làm việc. Bạn có thể xem trước các khóa chuyên môn."
              action={
                <Link
                  href="/courses"
                  className="btn-secondary px-4 py-2 text-sm"
                >
                  Xem khóa học
                </Link>
              }
            />
          ) : (
            <ul className="divide-y divide-line">
              {courses.map((c) => {
                const myAssign = c.assignments?.[0];
                const pct = Math.round(myAssign?.progressPct || 0);
                return (
                  <li key={c.id}>
                    <Link
                      href={`/courses/${c.id}`}
                      className="group grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-3 px-5 py-4 transition-colors hover:bg-wash sm:grid-cols-[1fr_160px_auto]"
                    >
                      <span className="min-w-0">
                        <span className="block truncate font-mono text-[11px] text-gold-deep">
                          {c.program?.title}
                        </span>
                        <span className="mt-0.5 block text-[14px] font-semibold text-ink group-hover:underline">
                          {c.title}
                        </span>
                        {c.description && (
                          <span className="mt-0.5 line-clamp-1 block text-[13px] text-muted">
                            {c.description}
                          </span>
                        )}
                        <span className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-muted">
                          <span className="inline-flex items-center gap-1">
                            <VideoCamera size={13} />
                            {c.modules?.length || 0} phần học
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Clock size={13} />~{c.estimatedMinutes} phút
                          </span>
                          {myAssign?.deadline && (
                            <span>
                              Hạn{' '}
                              {new Date(myAssign.deadline).toLocaleDateString(
                                'vi-VN',
                              )}
                            </span>
                          )}
                        </span>
                      </span>
                      <span className="col-span-2 flex items-center gap-3 sm:col-span-1">
                        <span className="progress-rail flex-1">
                          <span
                            className="progress-fill block"
                            style={{ width: `${pct}%` }}
                          />
                        </span>
                        <span className="type-figure w-9 text-right text-[12px] font-semibold text-ink">
                          {pct}%
                        </span>
                      </span>
                      <span className="col-start-2 row-start-1 flex items-center gap-2 sm:col-auto sm:row-auto">
                        <StatusBadge
                          status={myAssign?.status || 'NOT_STARTED'}
                        />
                        <ArrowRight
                          size={14}
                          className="hidden text-muted sm:block"
                        />
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>

        <Panel title="Cách hoàn thành" className="lg:col-span-4" flush>
          <ol className="divide-y divide-line">
            {STEPS.map((s, i) => (
              <li key={s.title} className="flex gap-3 px-5 py-3.5">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gold-soft font-mono text-[12px] font-semibold text-gold-deep">
                  {i + 1}
                </span>
                <span className="min-w-0">
                  <span className="flex items-center gap-1.5 text-[13px] font-semibold text-ink">
                    <span aria-hidden="true" className="text-muted">
                      {s.icon}
                    </span>
                    {s.title}
                  </span>
                  <span className="mt-0.5 block text-[12px] text-muted">
                    {s.text}
                  </span>
                </span>
              </li>
            ))}
          </ol>
        </Panel>
      </div>
    </AppShell>
  );
}
