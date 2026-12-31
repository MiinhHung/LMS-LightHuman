'use client';

import React, {
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import { useSearchParams } from 'next/navigation';
import { ArrowLeft, CheckCircle, ClipboardText } from '@phosphor-icons/react';
import { AppShell } from '@/components/layout/AppShell';
import { EmptyState, PageHeader, Panel, Tabs } from '@/components/ui/layout';
import { ListSkeleton, LoadError } from '@/components/ui/list';
import { apiFetch } from '@/lib/api';
import { FilterSelect, Notice } from '../_components/ui';
import { useLeaveGuard } from '../_components/use-leave-guard';
import { EssayGrading, type EssayDraft } from './_components/EssayGrading';
import { DetailSkeleton, QueueList } from './_components/GradingParts';
import {
  SubmissionGrading,
  type SubmissionDraft,
} from './_components/SubmissionGrading';
import {
  attemptItem,
  isWaiting,
  submissionItem,
  type GradingTab,
  type GradingView,
} from './_components/grading';

interface GradingData {
  waitingEssays: any[];
  gradedEssays: any[];
  submissions: any[];
}

export default function GradingPage() {
  return (
    <Suspense>
      <Grading />
    </Suspense>
  );
}

/**
 * List on the left, the open work and its grading form on the right; one at a time below `xl`.
 * The address holds what is open: `?tab=essays|assignments`, `?view=graded`, `?item=<id>`.
 */
function Grading() {
  const params = useSearchParams();
  const tab: GradingTab =
    params.get('tab') === 'assignments' ? 'assignments' : 'essays';
  const view: GradingView =
    params.get('view') === 'graded' ? 'graded' : 'waiting';
  const itemId = params.get('item');

  const [data, setData] = useState<GradingData | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [result, setResult] = useState('');
  const essayDrafts = useRef(new Map<string, EssayDraft>());
  const reviewDrafts = useRef(new Map<string, SubmissionDraft>());
  const topRef = useRef<HTMLDivElement>(null);
  const [hasDrafts, setHasDrafts] = useState(false);
  // Drafts live only on this page: moving between works keeps them, leaving does not
  useLeaveGuard(
    hasDrafts,
    'Điểm và nhận xét chưa lưu sẽ mất nếu bạn rời trang.',
  );

  /** A form that is back to how it started passes null and is forgotten. */
  function keepDraft<T>(drafts: Map<string, T>, id: string, draft: T | null) {
    if (draft) drafts.set(id, draft);
    else drafts.delete(id);
    setHasDrafts(essayDrafts.current.size + reviewDrafts.current.size > 0);
  }

  const load = useCallback(async () => {
    setError('');
    try {
      const [waitingEssays, gradedEssays, submissions] = await Promise.all([
        apiFetch<any[]>('/quizzes/pending-review'),
        apiFetch<any[]>('/quizzes/reviewed'),
        apiFetch<any[]>('/assignments/submissions'),
      ]);
      setData({ waitingEssays, gradedEssays, submissions });
    } catch (e: any) {
      setError(e?.message || 'Kiểm tra kết nối rồi thử lại.');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // The list and the open work swap places on small screens, so start each one at its top
  const shownItem = useRef(itemId);
  useEffect(() => {
    if (shownItem.current === itemId) return;
    shownItem.current = itemId;
    topRef.current?.scrollIntoView({ block: 'start' });
    topRef.current?.focus({ preventScroll: true });
  }, [itemId]);

  function go(
    next: { tab?: GradingTab; view?: GradingView; item?: string },
    replace = false,
  ) {
    const query = new URLSearchParams({ tab: next.tab ?? tab });
    if ((next.view ?? view) === 'graded') query.set('view', 'graded');
    if (next.item) query.set('item', next.item);
    window.history[replace ? 'replaceState' : 'pushState'](
      null,
      '',
      `?${query}`,
    );
  }

  const waitingSubmissions = (data?.submissions ?? [])
    .filter(isWaiting)
    // The API sorts newest first; whoever has waited longest is graded first
    .reverse();
  const gradedSubmissions = (data?.submissions ?? [])
    .filter((s) => !isWaiting(s))
    .sort((a, b) =>
      (b.review?.reviewedAt ?? '').localeCompare(a.review?.reviewedAt ?? ''),
    );
  const lists = {
    essays: {
      waiting: (data?.waitingEssays ?? []).map(attemptItem),
      graded: (data?.gradedEssays ?? []).map(attemptItem),
    },
    assignments: {
      waiting: waitingSubmissions.map(submissionItem),
      graded: gradedSubmissions.map(submissionItem),
    },
  };
  const all = lists[tab][view];
  const items =
    view === 'graded' && result
      ? all.filter((i) => i.passed === (result === 'passed'))
      : all;
  const linked = items.find((i) => i.id === itemId);
  // Wide screens always show something on the right; small ones start with the list
  const open = linked ?? items[0];

  function saved(message: string) {
    const index = items.findIndex((i) => i.id === open.id);
    const next = items[index + 1] ?? items[index - 1];
    keepDraft(essayDrafts.current, open.id, null);
    keepDraft(reviewDrafts.current, open.id, null);
    setNotice(message);
    // Leave the queue at once; the reload then fills the graded list
    setData(
      (d) =>
        d && {
          ...d,
          waitingEssays: d.waitingEssays.filter((a) => a.id !== open.id),
          submissions: d.submissions.filter((s) => s.id !== open.id),
        },
    );
    go({ item: next?.id }, true);
    load();
  }

  function renderDetail() {
    if (!data) return <DetailSkeleton />;
    if (!open) {
      return (
        <EmptyState
          icon={
            view === 'waiting' ? (
              <CheckCircle size={20} />
            ) : (
              <ClipboardText size={20} />
            )
          }
          title={
            view === 'waiting'
              ? 'Không còn bài nào chờ chấm'
              : 'Chưa có bài nào'
          }
          description={
            view === 'waiting'
              ? 'Bài học viên mới nộp sẽ hiện ở đây.'
              : 'Bài đã chấm sẽ hiện ở đây để bạn xem lại.'
          }
        />
      );
    }
    const shared = {
      hasNext: items.length > 1,
      onSaved: saved,
    };
    if (tab === 'essays') {
      return (
        <EssayGrading
          key={open.id}
          attemptId={open.id}
          draft={essayDrafts.current.get(open.id)}
          onDraft={(d) => keepDraft(essayDrafts.current, open.id, d)}
          {...shared}
        />
      );
    }
    const submission = data.submissions.find((s) => s.id === open.id);
    return (
      <SubmissionGrading
        key={open.id}
        submission={submission}
        others={data.submissions.filter(
          (s) =>
            s.id !== submission.id &&
            s.user.id === submission.user.id &&
            s.assignment.id === submission.assignment.id,
        )}
        draft={reviewDrafts.current.get(open.id)}
        onDraft={(d) => keepDraft(reviewDrafts.current, open.id, d)}
        {...shared}
      />
    );
  }

  const views = [
    { value: 'waiting', label: 'Chờ chấm' },
    { value: 'graded', label: 'Đã chấm' },
  ] as const;

  return (
    <AppShell requireMentor>
      <div className={linked ? 'max-xl:hidden' : ''}>
        <PageHeader title="Chấm bài">
          <Tabs
            label="Loại bài"
            value={tab}
            onChange={(next) => {
              setResult('');
              setNotice('');
              go({ tab: next });
            }}
            items={[
              {
                value: 'essays',
                label: 'Bài tự luận',
                count: data ? lists.essays.waiting.length : undefined,
              },
              {
                value: 'assignments',
                label: 'Bài thực hành',
                count: data ? lists.assignments.waiting.length : undefined,
              },
            ]}
          />
        </PageHeader>
      </div>

      <div ref={topRef} tabIndex={-1} className="scroll-mt-24 outline-none">
        {linked && (
          <button
            type="button"
            onClick={() => go({})}
            className="mb-4 inline-flex min-h-10 items-center gap-1.5 text-[14px] font-medium text-navy hover:underline xl:hidden"
          >
            <ArrowLeft size={16} aria-hidden="true" />
            Danh sách bài
          </button>
        )}
        {notice && (
          <div className="mb-5">
            <Notice tone="success" onDismiss={() => setNotice('')}>
              {notice}
            </Notice>
          </div>
        )}

        {error && !data ? (
          <Panel flush>
            <LoadError message={error} onRetry={load} />
          </Panel>
        ) : (
          <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-12">
            <Panel
              flush
              className={`xl:sticky xl:top-24 xl:col-span-4 xl:flex xl:max-h-[calc(100dvh-8rem)] xl:flex-col ${linked ? 'max-xl:hidden' : ''}`}
              bodyClassName="flex min-h-0 flex-col"
            >
              <div className="space-y-3 border-b border-line px-5 py-4">
                <div
                  role="group"
                  aria-label="Trạng thái chấm"
                  className="flex flex-wrap gap-2"
                >
                  {views.map((v) => (
                    <button
                      key={v.value}
                      type="button"
                      aria-pressed={view === v.value}
                      onClick={() => {
                        setResult('');
                        setNotice('');
                        go({ view: v.value });
                      }}
                      className={`h-9 rounded-full px-4 text-[14px] font-medium transition-colors max-md:h-10 ${
                        view === v.value
                          ? 'bg-subtle text-ink'
                          : 'text-muted hover:text-ink'
                      }`}
                    >
                      {v.label}
                      {data && (
                        <span className="ml-1.5 tabular-nums">
                          {lists[tab][v.value].length}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
                {view === 'graded' && (
                  <FilterSelect
                    label="Lọc theo kết quả"
                    value={result}
                    onChange={setResult}
                  >
                    <option value="">Tất cả kết quả</option>
                    <option value="passed">Đạt</option>
                    <option value="failed">
                      {tab === 'essays' ? 'Chưa đạt' : 'Cần chỉnh sửa'}
                    </option>
                  </FilterSelect>
                )}
              </div>
              <div className="min-h-0 xl:overflow-y-auto">
                {!data ? (
                  <ListSkeleton />
                ) : items.length === 0 ? (
                  <p className="px-5 py-6 text-[14px] text-muted">
                    {view === 'waiting'
                      ? 'Không còn bài nào chờ chấm.'
                      : 'Không có bài nào khớp.'}
                  </p>
                ) : (
                  <QueueList
                    items={items}
                    openId={open?.id}
                    kind={tab}
                    onOpen={(item) => {
                      setNotice('');
                      go({ item });
                    }}
                  />
                )}
              </div>
            </Panel>

            {/* No overflow-hidden here: it would stop the save bar from sticking */}
            <section
              aria-label="Bài đang mở"
              className={`rounded-2xl border border-line bg-white xl:col-span-8 ${linked ? '' : 'max-xl:hidden'}`}
            >
              {renderDetail()}
            </section>
          </div>
        )}
      </div>
    </AppShell>
  );
}
