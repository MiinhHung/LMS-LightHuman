'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { CheckCircle, Eye, PencilSimple, XCircle } from '@phosphor-icons/react';
import { AppShell } from '@/components/layout/AppShell';
import { EmptyState, PageHeader, Panel, Tabs } from '@/components/ui/layout';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { apiFetch } from '@/lib/api';
import {
  btnPrimary,
  btnPrimarySm,
  btnSecondary,
  btnSecondarySm,
  Field,
  iconBtn,
  inputCls,
  Modal,
  tableCls,
  TableSkeleton,
  tdCls,
  thCls,
  theadCls,
  Toolbar,
  trCls,
} from '../_components/ui';

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */
interface EssayAnswer {
  questionId: string;
  question: { content: string; points: number };
  essayText: string;
}

interface PendingAttempt {
  id: string;
  attemptNumber: number;
  percentage: number | null;
  status: string;
  startedAt: string;
  submittedAt: string;
  user: { id: string; fullName: string; email: string };
  quiz: { id: string; title: string; module?: { course?: { title: string } } };
  answers: EssayAnswer[];
}

interface Submission {
  id: string;
  attemptNumber: number;
  status: string;
  submittedAt: string;
  notes: string | null;
  externalLink: string | null;
  mediaAsset: { id: string; originalName: string; mimeType: string } | null;
  user: { id: string; fullName: string; email: string };
  assignment: {
    id: string;
    title: string;
    module: { course: { id: string; title: string } };
  };
  review: {
    score: number | null;
    comment: string | null;
    decision: string;
    reviewer: { id: string; fullName: string };
    reviewedAt: string;
  } | null;
}

type TabKey = 'essays' | 'graded' | 'assignments';

/* ------------------------------------------------------------------ */
/*  Main Page                                                          */
/* ------------------------------------------------------------------ */
export default function GradingPage() {
  const [tab, setTab] = useState<TabKey>('essays');
  const [essays, setEssays] = useState<PendingAttempt[]>([]);
  const [graded, setGraded] = useState<any[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(true);
  const [subStatus, setSubStatus] = useState<string>('');

  /* grading modal */
  const [gradingAttempt, setGradingAttempt] = useState<PendingAttempt | null>(
    null,
  );
  const [essayGrades, setEssayGrades] = useState<
    Record<string, { pointsAwarded: number; graderComment: string }>
  >({});

  /* assignment review modal */
  const [reviewSub, setReviewSub] = useState<Submission | null>(null);
  const [reviewDecision, setReviewDecision] = useState<
    'PASSED' | 'NEEDS_REVISION'
  >('PASSED');
  const [reviewScore, setReviewScore] = useState('');
  const [reviewComment, setReviewComment] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [ess, done, subs] = await Promise.all([
        apiFetch<PendingAttempt[]>('/quizzes/pending-review'),
        apiFetch<any[]>('/quizzes/reviewed'),
        apiFetch<Submission[]>(
          `/assignments/submissions${subStatus ? `?status=${subStatus}` : ''}`,
        ),
      ]);
      setEssays(ess);
      setGraded(done);
      setSubmissions(subs);
    } finally {
      setLoading(false);
    }
  }, [subStatus]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  /* ---- Essay grading ---- */
  function openEssayGrading(att: PendingAttempt) {
    setGradingAttempt(att);
    const initial: Record<
      string,
      { pointsAwarded: number; graderComment: string }
    > = {};
    att.answers?.forEach((a) => {
      initial[a.questionId] = { pointsAwarded: 0, graderComment: '' };
    });
    setEssayGrades(initial);
  }

  async function submitEssayGrades() {
    if (!gradingAttempt) return;
    const grades = Object.entries(essayGrades).map(([questionId, g]) => ({
      questionId,
      pointsAwarded: g.pointsAwarded,
      graderComment: g.graderComment || undefined,
    }));
    await apiFetch(`/quizzes/attempts/${gradingAttempt.id}/grade-essay`, {
      method: 'POST',
      body: JSON.stringify({ grades }),
    });
    setGradingAttempt(null);
    loadData();
  }

  /* ---- Assignment review ---- */
  function openAssignmentReview(sub: Submission) {
    setReviewSub(sub);
    setReviewDecision('PASSED');
    setReviewScore('');
    setReviewComment('');
  }

  async function submitAssignmentReview() {
    if (!reviewSub) return;
    await apiFetch(`/assignments/submissions/${reviewSub.id}/review`, {
      method: 'POST',
      body: JSON.stringify({
        decision: reviewDecision,
        score: reviewScore ? Number(reviewScore) : undefined,
        comment: reviewComment || undefined,
      }),
    });
    setReviewSub(null);
    loadData();
  }

  const SUB_FILTERS: { value: string; label: string }[] = [
    { value: '', label: 'Tất cả' },
    { value: 'SUBMITTED', label: 'Chờ chấm' },
    { value: 'PASSED', label: 'Đạt' },
    { value: 'NEEDS_REVISION', label: 'Cần sửa' },
  ];

  return (
    <AppShell requireMentor>
      <PageHeader
        title="Chấm điểm"
        description="Chấm bài kiểm tra tự luận và đánh giá bài thực hành của học viên."
      >
        <Tabs
          label="Loại bài"
          value={tab}
          onChange={setTab}
          items={[
            {
              value: 'essays',
              label: 'Tự luận chờ chấm',
              count: essays.length,
            },
            {
              value: 'graded',
              label: 'Tự luận đã chấm',
              count: graded.length,
            },
            {
              value: 'assignments',
              label: 'Bài thực hành',
              count: submissions.length,
            },
          ]}
        />
      </PageHeader>

      {tab === 'graded' ? (
        /* ========== GRADED ESSAYS TAB ========== */
        <Panel flush>
          {loading ? (
            <TableSkeleton />
          ) : graded.length === 0 ? (
            <EmptyState
              icon={<CheckCircle size={20} />}
              title="Chưa có bài tự luận nào được chấm"
              description="Bài đã chấm sẽ hiện ở đây để bạn xem lại."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className={tableCls}>
                <thead className={theadCls}>
                  <tr>
                    <th className={thCls}>Học viên</th>
                    <th className={thCls}>Bài kiểm tra</th>
                    <th className={`${thCls} text-right`}>Điểm</th>
                    <th className={thCls}>Kết quả</th>
                    <th className={thCls}>Người chấm</th>
                    <th className={`${thCls} text-right`}>Xem lại</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {graded.map((att) => (
                    <tr key={att.id} className={trCls}>
                      <td className={tdCls}>
                        <p className="font-medium text-ink">
                          {att.user.fullName}
                        </p>
                        <p className="text-[12px] text-muted">
                          {att.user.email}
                        </p>
                      </td>
                      <td className={tdCls}>
                        <p className="text-body">{att.quiz.title}</p>
                        <p className="text-[12px] text-muted">
                          {att.quiz.module?.course?.title || ''} · lần{' '}
                          {att.attemptNumber}
                        </p>
                      </td>
                      <td
                        className={`${tdCls} type-figure text-right text-ink`}
                      >
                        {Math.round(att.percentage ?? 0)}%
                      </td>
                      <td className={tdCls}>
                        <StatusBadge
                          status={att.passed ? 'PASSED' : 'FAILED'}
                        />
                      </td>
                      <td className={tdCls}>
                        <p className="text-body">
                          {att.gradedBy?.fullName || '—'}
                        </p>
                        <p className="type-figure text-[12px] text-muted">
                          {att.gradedAt
                            ? new Date(att.gradedAt).toLocaleString('vi-VN')
                            : ''}
                        </p>
                      </td>
                      <td className={`${tdCls} text-right`}>
                        <Link
                          href={`/quizzes/attempts/${att.id}`}
                          className={btnSecondarySm}
                        >
                          Xem bài làm
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      ) : tab === 'essays' ? (
        /* ========== ESSAYS TAB ========== */
        <Panel flush>
          {loading ? (
            <TableSkeleton />
          ) : essays.length === 0 ? (
            <EmptyState
              icon={<CheckCircle size={20} />}
              title="Đã chấm hết"
              description="Không có bài tự luận nào đang chờ chấm điểm."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className={tableCls}>
                <thead className={theadCls}>
                  <tr>
                    <th className={thCls}>Học viên</th>
                    <th className={thCls}>Bài kiểm tra</th>
                    <th className={`${thCls} text-right`}>Lần</th>
                    <th className={thCls}>Nộp lúc</th>
                    <th className={thCls}>Trạng thái</th>
                    <th className={`${thCls} text-right`}>Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {essays.map((att) => (
                    <tr key={att.id} className={trCls}>
                      <td className={tdCls}>
                        <p className="font-medium text-ink">
                          {att.user.fullName}
                        </p>
                        <p className="text-[12px] text-muted">
                          {att.user.email}
                        </p>
                      </td>
                      <td className={tdCls}>
                        <p className="text-body">{att.quiz.title}</p>
                        <p className="text-[12px] text-muted">
                          {att.quiz.module?.course?.title || ''}
                        </p>
                      </td>
                      <td className={`${tdCls} type-figure text-right`}>
                        {att.attemptNumber}
                      </td>
                      <td
                        className={`${tdCls} type-figure whitespace-nowrap text-[12px] text-muted`}
                      >
                        {new Date(att.submittedAt).toLocaleString('vi-VN')}
                      </td>
                      <td className={tdCls}>
                        <StatusBadge status={att.status} />
                      </td>
                      <td className={`${tdCls} text-right`}>
                        <button
                          type="button"
                          onClick={() => openEssayGrading(att)}
                          className={btnPrimarySm}
                        >
                          <PencilSimple size={13} />
                          Chấm điểm
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      ) : (
        /* ========== ASSIGNMENTS TAB ========== */
        <Panel flush>
          <Toolbar>
            <span className="text-[12px] font-medium text-muted">
              Trạng thái
            </span>
            <div
              role="group"
              aria-label="Lọc theo trạng thái"
              className="flex flex-wrap gap-1"
            >
              {SUB_FILTERS.map((f) => (
                <button
                  key={f.value}
                  type="button"
                  aria-pressed={subStatus === f.value}
                  onClick={() => setSubStatus(f.value)}
                  className={`rounded-full px-3 py-1 text-[12px] font-medium transition-colors ${
                    subStatus === f.value
                      ? 'bg-ink text-white'
                      : 'bg-subtle text-muted hover:text-ink'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </Toolbar>

          {loading ? (
            <TableSkeleton />
          ) : submissions.length === 0 ? (
            <EmptyState
              icon={<CheckCircle size={20} />}
              title="Không có bài nộp nào"
              description="Chưa có bài thực hành khớp với bộ lọc này."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className={tableCls}>
                <thead className={theadCls}>
                  <tr>
                    <th className={thCls}>Học viên</th>
                    <th className={thCls}>Bài tập / Khóa học</th>
                    <th className={`${thCls} text-right`}>Lần</th>
                    <th className={thCls}>Trạng thái</th>
                    <th className={thCls}>Nộp lúc</th>
                    <th className={`${thCls} text-right`}>Điểm</th>
                    <th className={`${thCls} text-right`}>Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {submissions.map((sub) => (
                    <tr key={sub.id} className={trCls}>
                      <td className={tdCls}>
                        <p className="font-medium text-ink">
                          {sub.user.fullName}
                        </p>
                        <p className="text-[12px] text-muted">
                          {sub.user.email}
                        </p>
                      </td>
                      <td className={tdCls}>
                        <p className="text-body">{sub.assignment.title}</p>
                        <p className="text-[12px] text-muted">
                          {sub.assignment.module.course.title}
                        </p>
                      </td>
                      <td className={`${tdCls} type-figure text-right`}>
                        {sub.attemptNumber}
                      </td>
                      <td className={tdCls}>
                        <StatusBadge status={sub.status} />
                      </td>
                      <td
                        className={`${tdCls} type-figure whitespace-nowrap text-[12px] text-muted`}
                      >
                        {new Date(sub.submittedAt).toLocaleString('vi-VN')}
                      </td>
                      <td className={`${tdCls} type-figure text-right`}>
                        {sub.review?.score != null
                          ? `${sub.review.score}đ`
                          : '—'}
                      </td>
                      <td className={`${tdCls} text-right`}>
                        <div className="flex items-center justify-end gap-1">
                          {sub.externalLink && (
                            <a
                              href={sub.externalLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={iconBtn}
                              aria-label="Mở link bài nộp"
                              title="Mở link bài nộp"
                            >
                              <Eye size={15} />
                            </a>
                          )}
                          {sub.status === 'SUBMITTED' && (
                            <button
                              type="button"
                              onClick={() => openAssignmentReview(sub)}
                              className={btnPrimarySm}
                            >
                              <PencilSimple size={13} />
                              Chấm
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      )}

      {/* ========== ESSAY GRADING MODAL ========== */}
      {gradingAttempt && (
        <Modal
          size="lg"
          title="Chấm bài tự luận"
          description={`${gradingAttempt.user.fullName} · ${gradingAttempt.quiz.title}`}
          onClose={() => setGradingAttempt(null)}
          footer={
            <>
              <button
                type="button"
                onClick={() => setGradingAttempt(null)}
                className={btnSecondary}
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={submitEssayGrades}
                className={btnPrimary}
              >
                <CheckCircle size={15} />
                Xác nhận chấm điểm
              </button>
            </>
          }
        >
          <ol className="space-y-4">
            {gradingAttempt.answers?.map((a, idx) => (
              <li
                key={a.questionId}
                className="rounded-xl border border-line bg-wash p-4"
              >
                <div className="flex items-baseline justify-between gap-3">
                  <p className="font-mono text-[11px] text-gold-deep">
                    Câu {idx + 1}
                  </p>
                  <p className="type-figure text-[12px] text-muted">
                    Tối đa {a.question.points} điểm
                  </p>
                </div>
                <p className="mt-1 text-[14px] font-medium text-ink">
                  {a.question.content}
                </p>
                <div className="mt-3 whitespace-pre-wrap rounded-xl border border-line bg-white p-3 text-[13px] text-body">
                  {a.essayText || '(Không có nội dung)'}
                </div>
                <div className="mt-3 grid gap-3 sm:grid-cols-[120px_1fr]">
                  <Field label="Điểm">
                    <input
                      type="number"
                      min={0}
                      max={a.question.points}
                      step={0.5}
                      value={essayGrades[a.questionId]?.pointsAwarded ?? 0}
                      onChange={(e) =>
                        setEssayGrades((prev) => ({
                          ...prev,
                          [a.questionId]: {
                            ...prev[a.questionId],
                            pointsAwarded: Number(e.target.value),
                          },
                        }))
                      }
                      className={`${inputCls} type-figure`}
                    />
                  </Field>
                  <Field label="Nhận xét (không bắt buộc)">
                    <textarea
                      rows={2}
                      value={essayGrades[a.questionId]?.graderComment ?? ''}
                      onChange={(e) =>
                        setEssayGrades((prev) => ({
                          ...prev,
                          [a.questionId]: {
                            ...prev[a.questionId],
                            graderComment: e.target.value,
                          },
                        }))
                      }
                      className={inputCls}
                    />
                  </Field>
                </div>
              </li>
            ))}
          </ol>
        </Modal>
      )}

      {/* ========== ASSIGNMENT REVIEW MODAL ========== */}
      {reviewSub && (
        <Modal
          title="Đánh giá bài thực hành"
          description={`${reviewSub.user.fullName} · ${reviewSub.assignment.title}`}
          onClose={() => setReviewSub(null)}
          footer={
            <>
              <button
                type="button"
                onClick={() => setReviewSub(null)}
                className={btnSecondary}
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={submitAssignmentReview}
                className={btnPrimary}
              >
                <CheckCircle size={15} />
                Gửi đánh giá
              </button>
            </>
          }
        >
          <div className="space-y-4">
            {(reviewSub.notes || reviewSub.externalLink) && (
              <div className="rounded-xl border border-line bg-wash p-3">
                {reviewSub.notes && (
                  <>
                    <p className="text-[12px] font-medium text-muted">
                      Ghi chú học viên
                    </p>
                    <p className="mt-1 whitespace-pre-wrap text-[13px] text-body">
                      {reviewSub.notes}
                    </p>
                  </>
                )}
                {reviewSub.externalLink && (
                  <a
                    href={reviewSub.externalLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 inline-flex items-center gap-1 text-[13px] font-medium text-navy hover:underline"
                  >
                    <Eye size={14} />
                    Mở link bài nộp
                  </a>
                )}
              </div>
            )}

            <fieldset>
              <legend className="mb-1.5 text-[12px] font-medium text-muted">
                Quyết định
              </legend>
              <div className="grid grid-cols-2 gap-2">
                {(['PASSED', 'NEEDS_REVISION'] as const).map((d) => {
                  const active = reviewDecision === d;
                  return (
                    <button
                      key={d}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setReviewDecision(d)}
                      className={`flex items-center justify-center gap-1.5 rounded-xl border px-4 py-2.5 text-[13px] font-medium transition-colors ${
                        active
                          ? d === 'PASSED'
                            ? 'border-success bg-success-soft text-success'
                            : 'border-danger bg-danger-soft text-danger'
                          : 'border-line text-muted hover:bg-wash'
                      }`}
                    >
                      {d === 'PASSED' ? (
                        <CheckCircle size={15} />
                      ) : (
                        <XCircle size={15} />
                      )}
                      {d === 'PASSED' ? 'Đạt' : 'Cần chỉnh sửa'}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <Field label="Điểm số (không bắt buộc)">
              <input
                type="number"
                min={0}
                max={100}
                value={reviewScore}
                onChange={(e) => setReviewScore(e.target.value)}
                placeholder="0 – 100"
                className={`${inputCls} type-figure`}
              />
            </Field>

            <Field label="Nhận xét">
              <textarea
                rows={3}
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="Nhận xét cho học viên…"
                className={inputCls}
              />
            </Field>
          </div>
        </Modal>
      )}
    </AppShell>
  );
}
