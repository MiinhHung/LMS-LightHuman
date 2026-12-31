'use client';

import React, { useState } from 'react';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { AssignmentSubmitForm } from './AssignmentSubmitForm';
import { assignmentTitle } from './course-outline';
import { LearnArticle } from './LearnArticle';
import { LearnFooter, type LearnNav } from './LearnFooter';
import { LessonNotes } from './LessonNotes';

const H2 = 'type-display text-[22px] leading-snug';

/** One practice assignment inside its module: the task, the criteria, the learner's work. */
export function AssignmentView({
  assignment,
  nav,
  reload,
}: {
  assignment: any;
  nav: LearnNav;
  reload: () => Promise<unknown>;
}) {
  const latest = assignment.submissions?.[0];
  const review = latest?.review;
  const [editing, setEditing] = useState(!latest);

  return (
    <>
      <LearnArticle
        title={assignmentTitle(assignment)}
        facts={
          <>
            <span>
              {assignment.isMandatory
                ? 'Bài thực hành'
                : 'Bài thực hành, không bắt buộc'}
            </span>
            <span>Thang điểm {assignment.maxScore}</span>
            {assignment.dueDate && (
              <span>
                Hạn nộp{' '}
                {new Date(assignment.dueDate).toLocaleDateString('vi-VN')}
              </span>
            )}
          </>
        }
      >
        <div className="space-y-10">
          <LessonNotes text={assignment.instructions} />

          {assignment.evaluationCriteria && (
            <section className="max-w-[66ch] space-y-2">
              <h2 className={H2}>Tiêu chí đánh giá</h2>
              <p className="whitespace-pre-line text-[17px] leading-[1.7]">
                {assignment.evaluationCriteria}
              </p>
            </section>
          )}

          <section className="space-y-4 border-t border-line pt-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className={H2}>Bài nộp của bạn</h2>
              {latest && <StatusBadge status={latest.status} />}
            </div>

            {latest && (
              <dl className="grid gap-x-6 gap-y-2 text-[15px] sm:grid-cols-[120px_1fr]">
                <dt className="text-muted">Nộp lúc</dt>
                <dd>{new Date(latest.submittedAt).toLocaleString('vi-VN')}</dd>
                {latest.notes && (
                  <>
                    <dt className="text-muted">Ghi chú</dt>
                    <dd className="whitespace-pre-line">{latest.notes}</dd>
                  </>
                )}
                {latest.externalLink && (
                  <>
                    <dt className="text-muted">Đường link</dt>
                    <dd className="min-w-0">
                      <a
                        href={latest.externalLink}
                        target="_blank"
                        rel="noreferrer"
                        className="break-all text-navy underline underline-offset-4"
                      >
                        {latest.externalLink}
                      </a>
                    </dd>
                  </>
                )}
                {latest.mediaAsset && (
                  <>
                    <dt className="text-muted">Tệp</dt>
                    <dd className="break-all">
                      {latest.mediaAsset.originalName || 'Đã đính kèm tệp'}
                    </dd>
                  </>
                )}
              </dl>
            )}

            {review && (
              <div className="rounded-xl bg-paper px-5 py-4">
                <p className="flex flex-wrap items-baseline justify-between gap-2 text-[15px] font-semibold text-ink">
                  Nhận xét của Mentor
                  {review.score !== null && (
                    <span className="tabular-nums">
                      {review.score}/{assignment.maxScore} điểm
                    </span>
                  )}
                </p>
                <p className="mt-1 whitespace-pre-line text-[16px] leading-[1.65]">
                  {review.comment || 'Mentor không để lại nhận xét.'}
                </p>
              </div>
            )}

            {editing ? (
              <AssignmentSubmitForm
                assignmentId={assignment.id}
                allowedFileTypes={assignment.allowedFileTypes}
                onCancel={latest ? () => setEditing(false) : undefined}
                onSubmitted={async () => {
                  await reload();
                  setEditing(false);
                }}
              />
            ) : (
              latest?.status !== 'PASSED' && (
                <button
                  type="button"
                  onClick={() => setEditing(true)}
                  className="btn-secondary h-11 px-5 text-[15px]"
                >
                  Nộp lại bài
                </button>
              )
            )}
          </section>
        </div>
      </LearnArticle>

      <LearnFooter nav={nav} nextIsPrimary={Boolean(latest)} />
    </>
  );
}
