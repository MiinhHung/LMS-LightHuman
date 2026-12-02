'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Bell,
  BookOpen,
  Check,
  Clock,
  MapPin,
  Play,
  VideoCamera,
} from '@phosphor-icons/react';
import { CompanyFeed } from '@/components/home/CompanyFeed';
import { AppShell } from '@/components/layout/AppShell';
import { CountUp } from '@/components/ui/CountUp';
import { EmptyState, Panel } from '@/components/ui/layout';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

type StageState = 'done' | 'current' | 'upcoming';

interface JourneyStage {
  id: string;
  short: string;
  title: string;
  state: StageState;
  lessonsDone: number;
  lessonsTotal: number;
}

/** "Module 3: Quy trình sơ vấn…" -> short "Module 3", title "Quy trình sơ vấn…" */
function splitModuleTitle(title: string) {
  const idx = title.indexOf(':');
  if (idx > 0 && idx < 24) {
    return {
      short: title.slice(0, idx).trim(),
      title: title.slice(idx + 1).trim(),
    };
  }
  return { short: title, title };
}

function buildJourney(assignment: any): JourneyStage[] {
  const modules: any[] = assignment?.course?.modules ?? [];
  let currentAssigned = false;
  return modules.map((m) => {
    const mandatory = (m.lessons ?? []).filter((l: any) => l.isMandatory);
    const lessonsDone = mandatory.filter(
      (l: any) => l.progresses?.[0]?.status === 'COMPLETED',
    ).length;
    const quizzes = (m.quizzes ?? []).filter((q: any) => q.isMandatory);
    const quizzesPassed = quizzes.every((q: any) =>
      (q.attempts ?? []).some((a: any) => a.passed === true),
    );
    const done = lessonsDone === mandatory.length && quizzesPassed;
    let state: StageState = done ? 'done' : 'upcoming';
    if (!done && !currentAssigned) {
      state = 'current';
      currentAssigned = true;
    }
    const { short, title } = splitModuleTitle(m.title);
    return {
      id: m.id,
      short: short.startsWith('Giai đoạn') ? 'Tổng quan' : short,
      title,
      state,
      lessonsDone,
      lessonsTotal: mandatory.length,
    };
  });
}

export default function LearnerDashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState<any>(null);
  const [progress, setProgress] = useState<any[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([
      apiFetch('/reports/learner-dashboard'),
      apiFetch<any[]>('/progress/my').catch(() => []),
    ])
      .then(([dash, prog]) => {
        setData(dash);
        setProgress(prog);
      })
      .catch((e) =>
        setError(e.message || 'Không tải được dữ liệu. Thử tải lại trang.'),
      )
      .finally(() => setLoading(false));
  }, []);

  const knowledgeAssignment = useMemo(
    () =>
      progress?.find((a) => a.course?.program?.type === 'KNOWLEDGE') ?? null,
    [progress],
  );
  const journey = useMemo(
    () => buildJourney(knowledgeAssignment),
    [knowledgeAssignment],
  );
  const doneCount = journey.filter((s) => s.state === 'done').length;
  const currentStage = journey.find((s) => s.state === 'current');

  // Vietnamese personal names put the given name last ("Nguyễn Thảo Vy" -> "Vy").
  // Longer names are usually role accounts ("Quản trị đào tạo Light Human"): keep them whole.
  const nameParts = user?.fullName?.trim().split(/\s+/) ?? [];
  const firstName =
    nameParts.length <= 4 ? (nameParts.at(-1) ?? '') : nameParts.join(' ');

  const today = new Date().toLocaleDateString('vi-VN', {
    weekday: 'long',
    day: 'numeric',
    month: 'numeric',
    year: 'numeric',
  });
  const overallPct = Math.round(
    knowledgeAssignment?.progressPct ?? data?.summary?.overallProgressPct ?? 0,
  );
  const nextSession = data?.upcomingSessions?.[0];
  const pendingQuizzes: any[] = data?.pendingQuizzes ?? [];

  return (
    <AppShell>
      {/* Greeting */}
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[13px] capitalize text-muted">{today}</p>
          <h1 className="type-display mt-1 text-[28px] sm:text-[32px]">
            Chào {firstName}, hôm nay học gì?
          </h1>
        </div>
        <p className="text-[13px] text-muted">
          {user?.profile?.jobTitle || 'Nhân viên Light Human'}
          {user?.profile?.department ? `, ${user.profile.department.name}` : ''}
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-5 rounded-xl border border-danger-line bg-danger-soft p-4 text-sm text-danger"
        >
          {error}
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-12">
        {/* A. Continue learning */}
        <section
          aria-labelledby="continue-title"
          className="animate-editorial-enter relative overflow-hidden rounded-2xl bg-ink bg-[radial-gradient(ellipse_at_90%_0%,rgba(31,53,118,0.95),transparent_60%)] p-6 text-white sm:p-7 lg:col-span-8"
        >
          <img
            src="/images/logo-emblem.png"
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute -right-12 -top-10 w-[320px] opacity-[0.07]"
          />
          <div className="relative flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="font-mono text-[11px] text-gold">Đang học</p>
              <p className="mt-1 truncate text-[13px] text-muted-on-dark">
                {knowledgeAssignment?.course?.title ?? 'Lộ trình đào tạo'}
              </p>
            </div>
            <div className="shrink-0 text-right">
              <p className="type-figure text-[30px] font-semibold leading-none text-gold">
                <CountUp value={overallPct} suffix="%" />
              </p>
              <p className="mt-1 text-[12px] text-muted-on-dark">
                {doneCount}/{journey.length || 0} chặng
              </p>
            </div>
          </div>

          <h2
            id="continue-title"
            className="type-display relative mt-5 max-w-xl text-[24px] leading-[1.15] text-white sm:text-[28px]"
          >
            {loading
              ? 'Đang tải lộ trình…'
              : currentStage
                ? currentStage.title
                : journey.length > 0
                  ? 'Bạn đã đi hết lộ trình'
                  : 'Chưa có lộ trình được giao'}
          </h2>
          {currentStage && (
            <p className="relative mt-2 text-[13px] text-muted-on-dark">
              {currentStage.short} · {currentStage.lessonsDone}/
              {currentStage.lessonsTotal} bài học bắt buộc
            </p>
          )}

          {/* Journey: one segment per stage */}
          {journey.length > 0 && (
            <ol
              aria-label="Lộ trình đào tạo Headhunter"
              className="stagger relative mt-6 grid gap-2"
              style={{
                gridTemplateColumns: `repeat(${journey.length}, minmax(0, 1fr))`,
              }}
            >
              {journey.map((s, i) => (
                <li
                  key={s.id}
                  style={{ ['--i' as string]: i } as React.CSSProperties}
                  aria-current={s.state === 'current' ? 'step' : undefined}
                >
                  <Link
                    href={`/courses/${knowledgeAssignment.courseId}`}
                    title={`${s.short}: ${s.title}`}
                    className="group block"
                  >
                    <span
                      className={`block h-1.5 rounded-full transition-colors ${
                        s.state === 'done'
                          ? 'bg-gold'
                          : s.state === 'current'
                            ? 'pulse-gold bg-gold/50'
                            : 'bg-white/15 group-hover:bg-white/25'
                      }`}
                    />
                    <span
                      className={`mt-2 flex items-center gap-1 truncate font-mono text-[11px] ${
                        s.state === 'upcoming' ? 'text-white/40' : 'text-gold'
                      }`}
                    >
                      {s.state === 'done' && <Check size={11} weight="bold" />}
                      {s.short}
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
          )}

          <div className="relative mt-6 flex flex-wrap items-center gap-3">
            {data?.nextLesson ? (
              <Link
                href={`/courses/${data.nextLesson.courseId}?lessonId=${data.nextLesson.lessonId}`}
                className="inline-flex max-w-full items-center gap-2.5 rounded-full bg-gold py-2 pl-2 pr-5 text-ink transition-colors hover:bg-gold-bright"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-ink text-gold">
                  <Play size={13} weight="fill" />
                </span>
                <span className="min-w-0 truncate text-[14px] font-semibold">
                  Học tiếp: {data.nextLesson.lessonTitle}
                </span>
              </Link>
            ) : (
              knowledgeAssignment && (
                <Link
                  href={`/courses/${knowledgeAssignment.courseId}`}
                  className="inline-flex items-center gap-2 rounded-full bg-gold px-5 py-2.5 text-[14px] font-semibold text-ink hover:bg-gold-bright"
                >
                  Mở khóa học <ArrowRight size={14} />
                </Link>
              )
            )}
          </div>
        </section>

        {/* B. This week */}
        <Panel
          title="Tuần này"
          className="lg:col-span-4"
          flush
          bodyClassName="divide-y divide-line"
        >
          <div className="px-5 py-4">
            <p className="text-[12px] font-medium text-muted">Lớp sắp tới</p>
            {nextSession ? (
              <Link
                href="/training-sessions"
                className="mt-2 flex gap-3 rounded-xl p-1 -m-1 hover:bg-wash"
              >
                <span className="flex w-12 shrink-0 flex-col items-center justify-center rounded-lg bg-gold-soft py-1.5 text-ink">
                  <span className="font-mono text-[10px] text-gold-deep">
                    Th{new Date(nextSession.session.sessionDate).getMonth() + 1}
                  </span>
                  <span className="type-figure text-[20px] font-semibold leading-none">
                    {new Date(nextSession.session.sessionDate).getDate()}
                  </span>
                </span>
                <span className="min-w-0">
                  <span className="line-clamp-2 block text-[13px] font-semibold leading-snug text-ink">
                    {nextSession.session.title}
                  </span>
                  <span className="mt-1 flex items-center gap-1.5 text-[12px] text-muted">
                    {nextSession.session.format === 'ONLINE' ? (
                      <VideoCamera size={12} />
                    ) : (
                      <MapPin size={12} />
                    )}
                    {nextSession.session.startTime}–
                    {nextSession.session.endTime}
                  </span>
                </span>
              </Link>
            ) : (
              <p className="mt-1.5 text-[13px] text-muted">
                Chưa đăng ký lớp nào.{' '}
                <Link
                  href="/training-sessions"
                  className="font-medium text-navy underline"
                >
                  Xem lịch
                </Link>
              </p>
            )}
          </div>

          <div className="px-5 py-4">
            <div className="flex items-baseline justify-between">
              <p className="text-[12px] font-medium text-muted">
                Bài kiểm tra cần làm
              </p>
              <span className="type-figure text-[13px] font-semibold text-ink">
                {pendingQuizzes.length}
              </span>
            </div>
            {pendingQuizzes.length === 0 ? (
              <p className="mt-1.5 text-[13px] text-muted">
                Không có bài nào đang chờ.
              </p>
            ) : (
              <ul className="mt-2 space-y-1">
                {pendingQuizzes.slice(0, 3).map((q) => (
                  <li key={q.quizId}>
                    <Link
                      href={`/courses/${q.courseId}?quizId=${q.quizId}`}
                      className="group flex items-center justify-between gap-2 rounded-lg py-1 text-[13px] text-ink"
                    >
                      <span className="truncate group-hover:underline">
                        {q.title.replace(/^Kiểm tra:\s*/, '')}
                      </span>
                      <ArrowRight size={13} className="shrink-0 text-muted" />
                    </Link>
                  </li>
                ))}
                {pendingQuizzes.length > 3 && (
                  <li>
                    <Link
                      href="/quizzes"
                      className="text-[12px] font-medium text-navy hover:underline"
                    >
                      và {pendingQuizzes.length - 3} bài khác
                    </Link>
                  </li>
                )}
              </ul>
            )}
          </div>

          <div className="flex items-center justify-between px-5 py-4">
            <p className="text-[12px] font-medium text-muted">Khóa quá hạn</p>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${
                (data?.summary?.overdue ?? 0) > 0
                  ? 'bg-danger-soft text-danger'
                  : 'bg-success-soft text-success'
              }`}
            >
              {(data?.summary?.overdue ?? 0) > 0
                ? `${data.summary.overdue} khóa`
                : 'Không có'}
            </span>
          </div>
        </Panel>

        {/* C. Courses */}
        <Panel
          title="Khóa học của tôi"
          action={{ href: '/courses', label: 'Tất cả' }}
          className="lg:col-span-8"
          flush
        >
          {loading ? (
            <div className="space-y-3 p-5">
              {[0, 1].map((n) => (
                <div
                  key={n}
                  className="h-14 animate-pulse rounded-xl bg-subtle"
                />
              ))}
            </div>
          ) : !data || data.assignments.length === 0 ? (
            <EmptyState
              compact
              icon={<BookOpen size={20} />}
              title="Chưa có khóa học nào"
              description="HR sẽ giao lộ trình khi bạn bắt đầu hội nhập."
            />
          ) : (
            <ul className="divide-y divide-line">
              {data.assignments.map((a: any) => (
                <li key={a.id}>
                  <Link
                    href={`/courses/${a.courseId}`}
                    className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 px-5 py-4 transition-colors hover:bg-wash sm:grid-cols-[1fr_180px_auto]"
                  >
                    <span className="min-w-0">
                      <span className="block font-mono text-[11px] text-gold-deep">
                        {a.course.program.type === 'ONBOARDING'
                          ? 'Hội nhập văn hóa'
                          : 'Đào tạo chuyên môn'}
                      </span>
                      <span className="mt-0.5 block truncate text-[14px] font-semibold text-ink">
                        {a.course.title}
                      </span>
                      {a.deadline && (
                        <span className="mt-0.5 flex items-center gap-1 text-[12px] text-muted">
                          <Clock size={12} />
                          Hạn {new Date(a.deadline).toLocaleDateString('vi-VN')}
                        </span>
                      )}
                    </span>
                    <span className="col-span-2 flex items-center gap-3 sm:col-span-1">
                      <span className="progress-rail flex-1">
                        <span
                          className="progress-fill block"
                          style={{ width: `${a.progressPct}%` }}
                        />
                      </span>
                      <span className="type-figure w-9 text-right text-[12px] font-semibold text-ink">
                        {Math.round(a.progressPct)}%
                      </span>
                    </span>
                    <span className="row-start-1 col-start-2 sm:row-auto sm:col-auto">
                      <StatusBadge status={a.status} />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        {/* D. Notifications */}
        <Panel
          title="Thông báo"
          action={{ href: '/notifications', label: 'Tất cả' }}
          className="lg:col-span-4"
          flush
        >
          {!data || data.recentNotifications.length === 0 ? (
            <EmptyState
              compact
              icon={<Bell size={20} />}
              title="Không có thông báo mới"
            />
          ) : (
            <ul className="divide-y divide-line">
              {data.recentNotifications.slice(0, 4).map((n: any) => (
                <li key={n.id}>
                  <Link
                    href={n.linkUrl || '/notifications'}
                    className="flex gap-3 px-5 py-3 transition-colors hover:bg-wash"
                  >
                    <span
                      aria-hidden="true"
                      className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${n.isRead ? 'bg-line-strong' : 'bg-amber'}`}
                    />
                    <span className="min-w-0">
                      <span
                        className={`line-clamp-1 block text-[13px] ${n.isRead ? 'text-body' : 'font-semibold text-ink'}`}
                      >
                        {n.title}
                      </span>
                      <span className="mt-0.5 line-clamp-2 block text-[12px] text-muted">
                        {n.message}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <div className="mt-10">
        <CompanyFeed />
      </div>
    </AppShell>
  );
}
