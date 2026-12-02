'use client';

import React, { useEffect, useState } from 'react';
import {
  ChartBar,
  ClipboardText,
  Paperclip,
  UploadSimple,
} from '@phosphor-icons/react';
import { AppShell } from '@/components/layout/AppShell';
import {
  EmptyState,
  PageHeader,
  Panel,
  StatTile,
} from '@/components/ui/layout';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { apiFetch, apiUploadFile } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

const fieldClass =
  'w-full rounded-xl border border-line bg-white px-3 py-2 text-[13px] outline-none focus:border-ink';

export default function AssignmentsPage() {
  const { user } = useAuth();
  const [assignments, setAssignments] = useState<any[]>([]);
  const [kpis, setKpis] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const [externalLink, setExternalLink] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const list = await apiFetch<any[]>('/assignments/my');
      setAssignments(list);
      const firstCourseId = list[0]?.module?.course?.id;
      if (firstCourseId && user) {
        const kpiList = await apiFetch<any[]>(
          `/assignments/kpi/${firstCourseId}/learner/${user.id}`,
        );
        setKpis(kpiList);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const handleSubmit = async (e: React.FormEvent, assignmentId: string) => {
    e.preventDefault();
    setSubmitting(true);
    setMsg('');
    try {
      let mediaAssetId: string | undefined;
      if (file) {
        const uploaded = await apiUploadFile(file, 'submission');
        mediaAssetId = uploaded.id;
      }
      await apiFetch(`/assignments/${assignmentId}/submit`, {
        method: 'POST',
        body: JSON.stringify({ notes, externalLink, mediaAssetId }),
      });
      setActiveId(null);
      setNotes('');
      setExternalLink('');
      setFile(null);
      setMsg('Đã nộp bài thực hành thành công.');
      await load();
    } catch (err: any) {
      setMsg(err.message || 'Nộp bài thất bại');
    } finally {
      setSubmitting(false);
    }
  };

  const submitted = assignments.filter((a) => a.submissions?.[0]).length;
  const reviewed = assignments.filter((a) => a.submissions?.[0]?.review).length;
  const achieved = kpis.filter(
    (k) => k.evaluations?.[0]?.isAchieved === true,
  ).length;

  return (
    <AppShell>
      <PageHeader
        title="Thực hành và KPI"
        description="Nộp bài thực hành Headhunter, xem nhận xét của Mentor và theo dõi KPI đầu ra."
      />

      {msg && (
        <div
          role="status"
          className="mb-5 rounded-xl border border-line bg-white px-4 py-3 text-[13px] text-ink"
        >
          {msg}
        </div>
      )}

      {loading && assignments.length === 0 ? (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="h-64 animate-pulse rounded-2xl bg-subtle lg:col-span-8" />
          <div className="h-64 animate-pulse rounded-2xl bg-subtle lg:col-span-4" />
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-8">
            <div className="grid grid-cols-3 gap-3">
              <StatTile label="Bài được giao" value={assignments.length} />
              <StatTile label="Đã nộp" value={submitted} />
              <StatTile label="Đã nhận xét" value={reviewed} tone="success" />
            </div>

            <Panel
              title="Bài tập được giao"
              flush
              bodyClassName="divide-y divide-line"
            >
              {assignments.length === 0 ? (
                <EmptyState
                  icon={<ClipboardText size={20} />}
                  title="Chưa có bài tập thực hành"
                  description="Mentor sẽ giao bài khi bạn đến chặng thực chiến trong lộ trình."
                />
              ) : (
                assignments.map((a) => {
                  const latest = a.submissions?.[0];
                  const open = activeId === a.id;
                  return (
                    <article key={a.id} className="space-y-3 px-5 py-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate font-mono text-[11px] text-gold-deep">
                            {a.module.course.title} · {a.module.title}
                          </p>
                          <h3 className="mt-0.5 text-[15px] font-semibold text-ink">
                            {a.title}
                          </h3>
                        </div>
                        <StatusBadge
                          status={latest?.status || 'NOT_STARTED'}
                          labelOverride={latest ? undefined : 'Chưa nộp'}
                        />
                      </div>

                      <p className="max-w-[68ch] text-[13px] leading-relaxed text-body">
                        {a.instructions}
                      </p>
                      {a.evaluationCriteria && (
                        <p className="rounded-xl bg-paper px-3.5 py-2.5 text-[12px] text-muted">
                          <strong className="font-semibold text-ink">
                            Tiêu chí đánh giá:
                          </strong>{' '}
                          {a.evaluationCriteria}
                        </p>
                      )}

                      {latest?.review && (
                        <div className="rounded-xl border border-line bg-wash px-3.5 py-3 text-[13px]">
                          <p className="flex flex-wrap items-baseline justify-between gap-2 font-semibold text-ink">
                            Nhận xét của Mentor
                            {latest.review.score !== null && (
                              <span className="type-figure text-[13px]">
                                {latest.review.score}/{a.maxScore} điểm
                              </span>
                            )}
                          </p>
                          <p className="mt-1 text-body">
                            {latest.review.comment || 'Không có nhận xét'}
                          </p>
                        </div>
                      )}

                      {open ? (
                        <form
                          onSubmit={(e) => handleSubmit(e, a.id)}
                          className="space-y-3 rounded-xl border border-line bg-wash p-4"
                        >
                          <div>
                            <label
                              htmlFor={`notes-${a.id}`}
                              className="mb-1 block text-[12px] font-medium text-ink"
                            >
                              Ghi chú bài làm
                            </label>
                            <textarea
                              id={`notes-${a.id}`}
                              rows={3}
                              value={notes}
                              onChange={(e) => setNotes(e.target.value)}
                              placeholder="Tóm tắt bài làm, báo cáo..."
                              className={fieldClass}
                            />
                          </div>
                          <div>
                            <label
                              htmlFor={`link-${a.id}`}
                              className="mb-1 block text-[12px] font-medium text-ink"
                            >
                              Đường link (tùy chọn)
                            </label>
                            <input
                              id={`link-${a.id}`}
                              type="url"
                              value={externalLink}
                              onChange={(e) => setExternalLink(e.target.value)}
                              placeholder="Google Docs / Drive / ghi âm Call Screen"
                              className={fieldClass}
                            />
                          </div>
                          <div className="flex flex-wrap items-end justify-between gap-3">
                            <div>
                              <label
                                htmlFor={`file-${a.id}`}
                                className="mb-1 flex items-center gap-1 text-[12px] font-medium text-ink"
                              >
                                <Paperclip size={13} />
                                Tệp đính kèm (tùy chọn)
                              </label>
                              <input
                                id={`file-${a.id}`}
                                type="file"
                                accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg"
                                onChange={(e) =>
                                  setFile(e.target.files?.[0] || null)
                                }
                                className="text-[12px] text-muted"
                              />
                            </div>
                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={() => setActiveId(null)}
                                className="btn-secondary px-4 py-1.5 text-[13px]"
                              >
                                Hủy
                              </button>
                              <button
                                type="submit"
                                disabled={submitting}
                                className="btn-primary inline-flex items-center gap-1.5 px-4 py-1.5 text-[13px]"
                              >
                                <UploadSimple size={14} />
                                {submitting ? 'Đang gửi...' : 'Gửi bài'}
                              </button>
                            </div>
                          </div>
                        </form>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setActiveId(a.id)}
                          className={`${latest ? 'btn-secondary' : 'btn-primary'} inline-flex items-center gap-1.5 px-4 py-1.5 text-[13px]`}
                        >
                          <UploadSimple size={14} />
                          {latest ? 'Nộp lại bài' : 'Nộp bài thực hành'}
                        </button>
                      )}
                    </article>
                  );
                })
              )}
            </Panel>
          </div>

          <Panel
            title="KPI đầu ra"
            description={
              kpis.length > 0
                ? `Đạt ${achieved}/${kpis.length} chỉ tiêu`
                : undefined
            }
            className="self-start lg:col-span-4"
            flush
          >
            {kpis.length === 0 ? (
              <EmptyState
                compact
                icon={<ChartBar size={20} />}
                title="Chưa có KPI được thiết lập"
                description="HR hoặc Mentor sẽ đặt chỉ tiêu cho chặng thực chiến."
              />
            ) : (
              <ul className="divide-y divide-line">
                {kpis.map((k) => {
                  const ev = k.evaluations?.[0];
                  return (
                    <li key={k.id} className="px-5 py-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate font-mono text-[11px] text-muted">
                            {k.stageName}
                          </p>
                          <p className="text-[13px] font-semibold text-ink">
                            {k.metricName}
                          </p>
                        </div>
                        {ev?.isAchieved === true ? (
                          <StatusBadge status="PASSED" />
                        ) : ev?.isAchieved === false ? (
                          <StatusBadge status="FAILED" />
                        ) : (
                          <StatusBadge
                            status="PENDING"
                            labelOverride="Chờ đánh giá"
                          />
                        )}
                      </div>
                      <dl className="mt-1.5 grid grid-cols-2 gap-2 text-[12px]">
                        <div>
                          <dt className="text-muted">Ngưỡng đặt ra</dt>
                          <dd className="font-mono text-ink">
                            {k.targetValue || (
                              <span className="font-sans italic text-muted">
                                Chưa cấu hình
                              </span>
                            )}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-muted">Kết quả thực tế</dt>
                          <dd className="font-mono text-ink">
                            {ev?.actualValue || '—'}
                          </dd>
                        </div>
                      </dl>
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>
        </div>
      )}
    </AppShell>
  );
}
