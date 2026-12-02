'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  CheckCircle,
  CheckSquareOffset,
  Clock,
  DownloadSimple,
  FilePdf,
  Lock,
  Play,
  VideoCamera,
  WarningCircle,
} from '@phosphor-icons/react';
import { AppShell } from '@/components/layout/AppShell';
import { EmptyState, PageHeader, Panel } from '@/components/ui/layout';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { LessonNotes } from '@/components/course/LessonNotes';
import { apiFetch } from '@/lib/api';

export default function CourseDetailPlayerPage() {
  const { id } = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const [course, setCourse] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Active view: 'lesson' | 'quiz'
  const [activeType, setActiveType] = useState<'lesson' | 'quiz'>('lesson');
  const [selectedLesson, setSelectedLesson] = useState<any>(null);
  const [liveWatchedPct, setLiveWatchedPct] = useState<{
    lessonId: string;
    pct: number;
  } | null>(null);
  const [selectedQuiz, setSelectedQuiz] = useState<any>(null);

  // Media signed URL
  const [mediaUrl, setMediaUrl] = useState<string>('');
  const [mediaLoading, setMediaLoading] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const watchedAccRef = useRef<number>(0);
  const completedLessonsRef = useRef<Set<string>>(new Set());

  // Quiz runner state
  const [attempt, setAttempt] = useState<any>(null);
  const [answers, setAnswers] = useState<
    Record<string, { selectedOptionIds: string[]; essayText: string }>
  >({});
  const [quizMessage, setQuizMessage] = useState('');
  const [quizSubmitting, setQuizSubmitting] = useState(false);
  const [timeLeftSec, setTimeLeftSec] = useState<number | null>(null);

  const loadCourse = useCallback(async () => {
    try {
      const data = await apiFetch<any>(`/courses/${id}`);
      setCourse(data);
      return data;
    } catch (err: any) {
      setError(err.message || 'Không thể tải khóa học');
      return null;
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadCourse().then((data) => {
      if (!data) return;
      const qLessonId = searchParams.get('lessonId');
      const qQuizId = searchParams.get('quizId');

      if (qQuizId) {
        for (const m of data.modules || []) {
          const q = m.quizzes?.find((x: any) => x.id === qQuizId);
          if (q) {
            setActiveType('quiz');
            setSelectedQuiz(q);
            return;
          }
        }
      }

      if (qLessonId) {
        for (const m of data.modules || []) {
          const l = m.lessons?.find((x: any) => x.id === qLessonId);
          if (l) {
            selectLesson(l);
            return;
          }
        }
      }

      const firstLesson = data.modules?.[0]?.lessons?.[0];
      if (firstLesson) {
        selectLesson(firstLesson);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const selectLesson = async (lesson: any) => {
    setActiveType('lesson');
    setSelectedLesson(lesson);
    setSelectedQuiz(null);
    setAttempt(null);
    setQuizMessage('');
    setMediaUrl('');

    const existingWatched = lesson.progresses?.[0]?.watchedSeconds || 0;
    watchedAccRef.current = existingWatched;

    if (lesson.mediaAssetId) {
      setMediaLoading(true);
      try {
        const res = await apiFetch<{ url: string }>(
          `/media/${lesson.mediaAssetId}/signed-url`,
        );
        setMediaUrl(res.url);
      } catch {
        setMediaUrl('');
      } finally {
        setMediaLoading(false);
      }
    } else if (lesson.externalVideoUrl) {
      setMediaUrl(lesson.externalVideoUrl);
    }

    if (lesson.type === 'PDF') {
      apiFetch(`/progress/lessons/${lesson.id}/pdf-open`, {
        method: 'POST',
      })
        .then(() => loadCourse())
        .catch(() => {});
    }
  };

  const sendVideoProgress = useCallback(
    async (
      lessonId: string,
      watchedSeconds: number,
      lastPos: number,
      duration?: number,
    ) => {
      try {
        const progress = await apiFetch<{
          status: string;
          watchedPercent: number;
        }>(`/progress/lessons/${lessonId}/video`, {
          method: 'POST',
          body: JSON.stringify({
            watchedSeconds,
            lastPositionSeconds: lastPos,
            durationSeconds: duration,
          }),
        });
        if (progress && typeof progress.watchedPercent === 'number') {
          setLiveWatchedPct({ lessonId, pct: progress.watchedPercent });
        }
        // Reload the curriculum only when the lesson flips to completed (unlocks the quiz),
        // not on every 5-second heartbeat.
        if (
          progress?.status === 'COMPLETED' &&
          !completedLessonsRef.current.has(lessonId)
        ) {
          completedLessonsRef.current.add(lessonId);
          await loadCourse();
        }
      } catch {
        // Keep silent during background heartbeat
      }
    },
    [loadCourse],
  );

  // Periodic video heartbeat while playing
  useEffect(() => {
    if (activeType !== 'lesson' || selectedLesson?.type !== 'VIDEO') return;
    const timer = setInterval(() => {
      const v = videoRef.current;
      if (v && !v.paused && !v.ended) {
        watchedAccRef.current += 5;
        sendVideoProgress(
          selectedLesson.id,
          watchedAccRef.current,
          v.currentTime,
          Number.isFinite(v.duration) ? v.duration : undefined,
        );
      }
    }, 5000);
    return () => clearInterval(timer);
  }, [activeType, selectedLesson, sendVideoProgress]);

  const handleConfirmPdf = async () => {
    if (!selectedLesson) return;
    await apiFetch(`/progress/lessons/${selectedLesson.id}/confirm`, {
      method: 'POST',
    });
    const refreshed = await loadCourse();
    const updatedLesson = refreshed?.modules
      ?.flatMap((m: any) => m.lessons)
      ?.find((l: any) => l.id === selectedLesson.id);
    if (updatedLesson) setSelectedLesson(updatedLesson);
  };

  // Quiz countdown timer
  useEffect(() => {
    if (timeLeftSec === null || timeLeftSec <= 0) return;
    const t = setTimeout(
      () => setTimeLeftSec((prev) => (prev ? prev - 1 : 0)),
      1000,
    );
    return () => clearTimeout(t);
  }, [timeLeftSec]);

  const handleStartQuiz = async (quiz: any) => {
    setQuizMessage('');
    try {
      const started = await apiFetch<any>(`/quizzes/${quiz.id}/start`, {
        method: 'POST',
      });
      setAttempt(started);
      setAnswers({});
      if (started.quiz?.timeLimitMinutes) {
        const elapsedSec = Math.floor(
          (Date.now() - new Date(started.startedAt).getTime()) / 1000,
        );
        const remaining = Math.max(
          0,
          started.quiz.timeLimitMinutes * 60 - elapsedSec,
        );
        setTimeLeftSec(remaining);
      } else {
        setTimeLeftSec(null);
      }
    } catch (err: any) {
      setQuizMessage(err.message || 'Không thể bắt đầu bài kiểm tra');
    }
  };

  const handleSubmitQuiz = async () => {
    if (!attempt) return;
    setQuizSubmitting(true);
    setQuizMessage('');
    try {
      const payload = {
        answers: attempt.quiz.questions.map((q: any) => ({
          questionId: q.id,
          selectedOptionIds: answers[q.id]?.selectedOptionIds || [],
          essayText: answers[q.id]?.essayText || '',
        })),
      };
      const result = await apiFetch<any>(
        `/quizzes/attempts/${attempt.id}/submit`,
        {
          method: 'POST',
          body: JSON.stringify(payload),
        },
      );
      setAttempt(result);
      setTimeLeftSec(null);
      await loadCourse();
    } catch (err: any) {
      setQuizMessage(err.message || 'Nộp bài thất bại');
    } finally {
      setQuizSubmitting(false);
    }
  };

  const toggleOption = (
    questionId: string,
    optionId: string,
    isMultiple: boolean,
  ) => {
    setAnswers((prev) => {
      const cur = prev[questionId] || { selectedOptionIds: [], essayText: '' };
      if (!isMultiple) {
        return {
          ...prev,
          [questionId]: { ...cur, selectedOptionIds: [optionId] },
        };
      }
      const exists = cur.selectedOptionIds.includes(optionId);
      return {
        ...prev,
        [questionId]: {
          ...cur,
          selectedOptionIds: exists
            ? cur.selectedOptionIds.filter((x) => x !== optionId)
            : [...cur.selectedOptionIds, optionId],
        },
      };
    });
  };

  if (loading) {
    return (
      <AppShell>
        <div className="mb-6 h-16 w-2/3 animate-pulse rounded-2xl bg-subtle" />
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="h-96 animate-pulse rounded-2xl bg-subtle lg:col-span-4" />
          <div className="h-96 animate-pulse rounded-2xl bg-subtle lg:col-span-8" />
        </div>
      </AppShell>
    );
  }

  if (error || !course) {
    return (
      <AppShell>
        <PageHeader
          title="Khóa học"
          back={{ href: '/courses', label: 'Khóa học chuyên môn' }}
        />
        <Panel>
          <EmptyState
            icon={<WarningCircle size={20} />}
            title={error || 'Không tìm thấy khóa học'}
            description="Khóa học có thể đã bị gỡ hoặc chưa được giao cho bạn."
            action={
              <Link href="/courses" className="btn-secondary px-4 py-2 text-sm">
                Quay lại danh sách khóa học
              </Link>
            }
          />
        </Panel>
      </AppShell>
    );
  }

  const myAssignment = course.assignments?.[0];

  // Check sequential module locking
  const isModuleLocked = (idx: number) => {
    if (idx === 0) return false;
    const prevMod = course.modules[idx - 1];
    if (!prevMod?.unlockNextOnPass) return false;
    const mandatoryQuizzes = (prevMod.quizzes || []).filter(
      (q: any) => q.isMandatory,
    );
    return !mandatoryQuizzes.every((q: any) =>
      (q.attempts || []).some((a: any) => a.passed === true),
    );
  };

  const isOnboarding = course.program?.type === 'ONBOARDING';
  const numberOffset = course.modules?.[0]?.title?.startsWith('Giai đoạn')
    ? 0
    : 1;
  const allLessons: any[] = (course.modules || []).flatMap(
    (m: any) => m.lessons || [],
  );
  const lessonsDone = allLessons.filter(
    (l) => l.progresses?.[0]?.status === 'COMPLETED',
  ).length;

  const itemClass = (active: boolean) =>
    `flex w-full items-start gap-2.5 py-2.5 pl-12 pr-4 text-left text-[13px] transition-colors disabled:cursor-not-allowed ${
      active
        ? 'bg-gold-soft text-ink shadow-[inset_3px_0_0_var(--color-gold)]'
        : 'text-body hover:bg-wash disabled:opacity-50 disabled:hover:bg-transparent'
    }`;

  const lessonStatus = selectedLesson?.progresses?.[0]?.status;
  const watchedPct = selectedLesson
    ? Math.round(
        (liveWatchedPct && liveWatchedPct.lessonId === selectedLesson.id
          ? liveWatchedPct.pct
          : selectedLesson.progresses?.[0]?.watchedPercent) || 0,
      )
    : 0;

  return (
    <AppShell>
      <PageHeader
        back={{
          href: isOnboarding ? '/onboarding' : '/courses',
          label: isOnboarding ? 'Hội nhập văn hóa' : 'Khóa học chuyên môn',
        }}
        title={course.title}
        description={
          course.objectives ? (
            <span className="line-clamp-2">{course.objectives}</span>
          ) : undefined
        }
        actions={
          myAssignment && (
            <div className="flex items-center gap-4 rounded-2xl border border-line bg-white px-4 py-2.5">
              <div>
                <p className="text-[12px] text-muted">Tiến độ khóa học</p>
                <div className="mt-0.5 flex items-center gap-2.5">
                  <span className="type-figure text-[20px] font-semibold leading-none text-ink">
                    {Math.round(myAssignment.progressPct)}%
                  </span>
                  <span className="progress-rail w-24">
                    <span
                      className="progress-fill block"
                      style={{ width: `${myAssignment.progressPct}%` }}
                    />
                  </span>
                </div>
              </div>
              <StatusBadge status={myAssignment.status} />
            </div>
          )
        }
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Curriculum */}
        <aside className="lg:col-span-4">
          <nav
            aria-label="Nội dung khóa học"
            className="overflow-hidden rounded-2xl border border-line bg-white lg:sticky lg:top-20 lg:flex lg:max-h-[calc(100vh-6.5rem)] lg:flex-col"
          >
            <div className="flex items-baseline justify-between gap-3 border-b border-line px-5 py-3.5">
              <h2 className="text-[15px] font-semibold text-ink">
                Nội dung khóa học
              </h2>
              <span className="font-mono text-[12px] text-muted">
                {lessonsDone}/{allLessons.length} bài
              </span>
            </div>

            <ol className="divide-y divide-line lg:min-h-0 lg:overflow-y-auto">
              {course.modules?.map((mod: any, modIdx: number) => {
                const locked = isModuleLocked(modIdx);
                const modLessons: any[] = mod.lessons || [];
                const modDone = modLessons.filter(
                  (l) => l.progresses?.[0]?.status === 'COMPLETED',
                ).length;
                const modComplete =
                  modLessons.length > 0 && modDone === modLessons.length;
                return (
                  <li key={mod.id} className="py-1.5">
                    <div className="flex items-start gap-3 px-4 py-2">
                      <span
                        className={`mt-px flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-mono text-[11px] font-semibold ${
                          locked
                            ? 'bg-subtle text-muted'
                            : modComplete
                              ? 'bg-gold text-ink'
                              : 'bg-ink text-gold'
                        }`}
                        aria-hidden="true"
                      >
                        {locked ? <Lock size={12} /> : modIdx + numberOffset}
                      </span>
                      <div className="min-w-0 flex-1">
                        <h3 className="text-[13px] font-semibold leading-snug text-ink">
                          {mod.title}
                        </h3>
                        {locked ? (
                          <p className="mt-0.5 text-[12px] text-muted">
                            <span className="sr-only">Đang khóa. </span>
                            Mở khi bạn đạt bài kiểm tra của chặng trước
                          </p>
                        ) : (
                          modLessons.length > 0 && (
                            <p className="mt-0.5 font-mono text-[11px] text-muted">
                              {modDone}/{modLessons.length} bài học
                            </p>
                          )
                        )}
                      </div>
                    </div>

                    <ul>
                      {modLessons.map((lesson: any) => {
                        const st =
                          lesson.progresses?.[0]?.status || 'NOT_STARTED';
                        const active =
                          activeType === 'lesson' &&
                          selectedLesson?.id === lesson.id;
                        return (
                          <li key={lesson.id}>
                            <button
                              type="button"
                              disabled={locked}
                              aria-current={active ? 'true' : undefined}
                              onClick={() => selectLesson(lesson)}
                              className={itemClass(active)}
                            >
                              <span
                                aria-hidden="true"
                                className="mt-0.5 shrink-0 text-muted"
                              >
                                {lesson.type === 'VIDEO' ? (
                                  <VideoCamera size={15} />
                                ) : (
                                  <FilePdf size={15} />
                                )}
                              </span>
                              <span className="min-w-0 flex-1 leading-snug">
                                {lesson.title}
                              </span>
                              {st === 'COMPLETED' ? (
                                <CheckCircle
                                  size={16}
                                  weight="fill"
                                  className="shrink-0 text-success"
                                  aria-label="Đã hoàn thành"
                                />
                              ) : (
                                lesson.estimatedMinutes > 0 && (
                                  <span className="shrink-0 font-mono text-[11px] text-muted">
                                    {lesson.estimatedMinutes} ph
                                  </span>
                                )
                              )}
                            </button>
                          </li>
                        );
                      })}

                      {mod.quizzes?.map((q: any) => {
                        const active =
                          activeType === 'quiz' && selectedQuiz?.id === q.id;
                        const passed = q.attempts?.some((a: any) => a.passed);
                        return (
                          <li key={q.id}>
                            <button
                              type="button"
                              disabled={locked}
                              aria-current={active ? 'true' : undefined}
                              onClick={() => {
                                setActiveType('quiz');
                                setSelectedQuiz(q);
                                setAttempt(null);
                                setQuizMessage('');
                              }}
                              className={itemClass(active)}
                            >
                              <CheckSquareOffset
                                size={15}
                                aria-hidden="true"
                                className="mt-0.5 shrink-0 text-gold-deep"
                              />
                              <span className="min-w-0 flex-1 font-medium leading-snug">
                                {q.title.startsWith('Kiểm tra')
                                  ? q.title
                                  : `Kiểm tra: ${q.title}`}
                              </span>
                              {passed && (
                                <CheckCircle
                                  size={16}
                                  weight="fill"
                                  className="shrink-0 text-success"
                                  aria-label="Đã đạt"
                                />
                              )}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </li>
                );
              })}
            </ol>
          </nav>
        </aside>

        {/* Lesson / quiz content */}
        <section className="min-w-0 lg:col-span-8">
          {activeType === 'lesson' && selectedLesson ? (
            <article className="overflow-hidden rounded-2xl border border-line bg-white">
              <header className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 font-mono text-[11px] text-gold-deep">
                    {selectedLesson.type === 'VIDEO' ? (
                      <VideoCamera size={13} />
                    ) : (
                      <FilePdf size={13} />
                    )}
                    {selectedLesson.type === 'VIDEO'
                      ? 'Bài giảng video'
                      : 'Tài liệu PDF'}
                    {selectedLesson.estimatedMinutes
                      ? ` · ~${selectedLesson.estimatedMinutes} phút`
                      : ''}
                  </p>
                  <h2 className="type-display mt-1 text-[22px] leading-tight sm:text-[24px]">
                    {selectedLesson.title}
                  </h2>
                </div>
                <StatusBadge status={lessonStatus || 'NOT_STARTED'} />
              </header>

              <div className="space-y-5 px-5 py-5 sm:px-6">
                {selectedLesson.description && (
                  <div className="max-w-[72ch]">
                    <LessonNotes text={selectedLesson.description} />
                  </div>
                )}

                {mediaLoading ? (
                  <div className="flex aspect-video w-full items-center justify-center rounded-xl border border-line bg-paper text-[13px] text-muted">
                    Đang tạo liên kết bảo mật để tải nội dung...
                  </div>
                ) : selectedLesson.type === 'VIDEO' ? (
                  mediaUrl ? (
                    <video
                      ref={videoRef}
                      src={mediaUrl}
                      controls
                      className="aspect-video w-full rounded-xl bg-navy-deep"
                      onLoadedMetadata={() => {
                        const pos =
                          selectedLesson.progresses?.[0]?.lastPositionSeconds ||
                          0;
                        if (videoRef.current && pos > 0) {
                          videoRef.current.currentTime = pos;
                        }
                      }}
                      onPause={() => {
                        if (videoRef.current) {
                          sendVideoProgress(
                            selectedLesson.id,
                            watchedAccRef.current,
                            videoRef.current.currentTime,
                            Number.isFinite(videoRef.current.duration)
                              ? videoRef.current.duration
                              : undefined,
                          );
                        }
                      }}
                      onEnded={() => {
                        if (videoRef.current) {
                          const dur = Number.isFinite(videoRef.current.duration)
                            ? videoRef.current.duration
                            : selectedLesson.estimatedMinutes * 60;
                          sendVideoProgress(selectedLesson.id, dur, dur, dur);
                        }
                      }}
                    />
                  ) : (
                    <EmptyState
                      compact
                      icon={<Play size={20} />}
                      title="Chưa có video cho bài học này"
                      description="Admin chưa tải lên tệp video. Bạn có thể chuyển sang bài khác trong danh sách."
                    />
                  )
                ) : mediaUrl ? (
                  <iframe
                    src={mediaUrl}
                    title={selectedLesson.title}
                    className="h-[70vh] min-h-[480px] w-full rounded-xl border border-line bg-white"
                  />
                ) : (
                  <EmptyState
                    compact
                    icon={<FilePdf size={20} />}
                    title="Chưa có tệp PDF cho bài học này"
                    description="Admin chưa tải lên tài liệu. Bạn vẫn có thể đánh dấu hoàn thành."
                  />
                )}
              </div>

              {/* Completion bar */}
              {!mediaLoading && (
                <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-wash px-5 py-3 sm:px-6">
                  {selectedLesson.type === 'VIDEO' ? (
                    mediaUrl ? (
                      <>
                        <div className="flex items-center gap-3">
                          <span className="text-[12px] text-muted">Đã xem</span>
                          <span className="progress-rail w-32">
                            <span
                              className="progress-fill block"
                              style={{ width: `${watchedPct}%` }}
                            />
                          </span>
                          <span className="type-figure text-[13px] font-semibold text-ink">
                            {watchedPct}%
                          </span>
                        </div>
                        <span className="text-[12px] text-muted">
                          Tiến độ được tự động lưu khi bạn phát / tạm dừng video
                        </span>
                      </>
                    ) : (
                      <span className="text-[12px] text-muted">
                        Video chưa sẵn sàng
                      </span>
                    )
                  ) : (
                    <>
                      <div>
                        {mediaUrl && selectedLesson.allowDownload && (
                          <a
                            href={mediaUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="btn-secondary inline-flex items-center gap-1.5 px-3.5 py-1.5 text-[13px]"
                          >
                            <DownloadSimple size={14} />
                            Mở / tải PDF trong tab mới
                          </a>
                        )}
                      </div>
                      {lessonStatus !== 'COMPLETED' ? (
                        <button
                          type="button"
                          onClick={handleConfirmPdf}
                          className="btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-[13px]"
                        >
                          <CheckCircle size={15} />
                          {mediaUrl
                            ? 'Đánh dấu đã đọc hoàn thành'
                            : 'Đánh dấu hoàn thành'}
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-success">
                          <CheckCircle size={15} weight="fill" />
                          Đã hoàn thành bài này
                        </span>
                      )}
                    </>
                  )}
                </footer>
              )}
            </article>
          ) : activeType === 'quiz' && selectedQuiz ? (
            <article className="overflow-clip rounded-2xl border border-line bg-white">
              <header className="border-b border-line px-5 py-4 sm:px-6">
                <p className="flex items-center gap-1.5 font-mono text-[11px] text-gold-deep">
                  <CheckSquareOffset size={13} />
                  Bài kiểm tra kiến thức
                </p>
                <h2 className="type-display mt-1 text-[22px] leading-tight sm:text-[24px]">
                  {selectedQuiz.title}
                </h2>
                {selectedQuiz.description && (
                  <p className="mt-1 max-w-[72ch] text-[13px] text-muted">
                    {selectedQuiz.description}
                  </p>
                )}
              </header>

              <dl className="grid grid-cols-2 divide-line border-b border-line sm:grid-cols-4 sm:divide-x">
                {[
                  {
                    label: 'Điểm đạt',
                    value: `${selectedQuiz.passingScore}%`,
                  },
                  {
                    label: 'Thời gian',
                    value: selectedQuiz.timeLimitMinutes
                      ? `${selectedQuiz.timeLimitMinutes} phút`
                      : 'Không giới hạn',
                  },
                  {
                    label: 'Số lượt tối đa',
                    value: selectedQuiz.maxAttempts,
                  },
                  {
                    label: 'Số câu hỏi',
                    value: selectedQuiz._count?.questions || 0,
                  },
                ].map((s) => (
                  <div key={s.label} className="px-5 py-3">
                    <dt className="text-[12px] text-muted">{s.label}</dt>
                    <dd className="type-figure mt-0.5 text-[15px] font-semibold text-ink">
                      {s.value}
                    </dd>
                  </div>
                ))}
              </dl>

              <div className="space-y-5 px-5 py-5 sm:px-6">
                {quizMessage && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-xl border border-danger-line bg-danger-soft px-3.5 py-3 text-[13px] text-danger"
                  >
                    <WarningCircle size={17} className="mt-px shrink-0" />
                    <span>{quizMessage}</span>
                  </div>
                )}

                {!attempt ? (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-gold-soft px-4 py-3.5">
                      <p className="text-[13px] text-body">
                        {selectedQuiz.attempts?.length > 0
                          ? `Bạn đã làm ${selectedQuiz.attempts.length}/${selectedQuiz.maxAttempts} lượt.`
                          : 'Bạn chưa làm bài này. Chuẩn bị xong thì bấm bắt đầu.'}
                      </p>
                      <button
                        type="button"
                        onClick={() => handleStartQuiz(selectedQuiz)}
                        className="btn-primary inline-flex items-center gap-1.5 px-5 py-2 text-[13px]"
                      >
                        Bắt đầu làm bài
                        <ArrowRight size={14} />
                      </button>
                    </div>

                    {selectedQuiz.attempts?.length > 0 && (
                      <div>
                        <h3 className="mb-2 text-[13px] font-semibold text-ink">
                          Lịch sử các lần làm bài
                        </h3>
                        <ul className="divide-y divide-line rounded-xl border border-line">
                          {selectedQuiz.attempts.map((att: any) => (
                            <li
                              key={att.id}
                              className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-[13px]"
                            >
                              <div className="flex items-baseline gap-3">
                                <span className="font-medium text-ink">
                                  Lần {att.attemptNumber}
                                </span>
                                <span className="font-mono text-[11px] text-muted">
                                  {att.submittedAt
                                    ? new Date(att.submittedAt).toLocaleString(
                                        'vi-VN',
                                      )
                                    : 'Đang làm dở'}
                                </span>
                              </div>
                              <div className="flex items-center gap-3">
                                {att.percentage !== null && (
                                  <span className="type-figure font-semibold text-ink">
                                    {att.percentage}%
                                  </span>
                                )}
                                <StatusBadge
                                  status={
                                    att.status === 'PENDING_REVIEW'
                                      ? 'PENDING_REVIEW'
                                      : att.passed === true
                                        ? 'PASSED'
                                        : att.passed === false
                                          ? 'FAILED'
                                          : att.status
                                  }
                                />
                                <Link
                                  href={`/quizzes/attempts/${att.id}`}
                                  className="text-[12px] font-medium text-navy hover:underline"
                                >
                                  Chi tiết
                                </Link>
                              </div>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </>
                ) : attempt.status !== 'IN_PROGRESS' ? (
                  <div className="rounded-xl border border-line bg-wash p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-[13px] text-muted">
                          Kết quả lần {attempt.attemptNumber}
                        </p>
                        <p className="type-figure mt-1 text-[36px] font-semibold leading-none text-ink">
                          {attempt.percentage ?? 0}%
                        </p>
                      </div>
                      <StatusBadge
                        status={
                          attempt.status === 'PENDING_REVIEW'
                            ? 'PENDING_REVIEW'
                            : attempt.passed
                              ? 'PASSED'
                              : 'FAILED'
                        }
                      />
                    </div>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <Link
                        href={`/quizzes/attempts/${attempt.id}`}
                        className="btn-primary px-4 py-2 text-[13px]"
                      >
                        Xem chi tiết bài làm
                      </Link>
                      <button
                        type="button"
                        onClick={() => setAttempt(null)}
                        className="btn-secondary px-4 py-2 text-[13px]"
                      >
                        Quay lại
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {timeLeftSec !== null && (
                      <div
                        role="timer"
                        aria-label="Thời gian còn lại"
                        className="sticky top-16 z-10 flex items-center justify-between rounded-xl border border-line bg-warn-soft px-4 py-2.5 text-[13px] font-medium text-warn"
                      >
                        <span className="flex items-center gap-1.5">
                          <Clock size={15} /> Thời gian còn lại
                        </span>
                        <span className="type-figure text-[15px] font-semibold">
                          {Math.floor(timeLeftSec / 60)}:
                          {String(timeLeftSec % 60).padStart(2, '0')}
                        </span>
                      </div>
                    )}

                    {attempt.quiz.questions.map((q: any, qIdx: number) => {
                      const isMulti = q.type === 'MULTIPLE_CHOICE';
                      const cur = answers[q.id] || {
                        selectedOptionIds: [],
                        essayText: '',
                      };
                      return (
                        <fieldset
                          key={q.id}
                          className="space-y-3 rounded-xl border border-line p-4"
                        >
                          <legend className="sr-only">Câu {qIdx + 1}</legend>
                          <div className="flex items-start justify-between gap-3">
                            <p className="text-[14px] font-semibold leading-snug text-ink">
                              <span className="mr-1.5 font-mono text-[12px] text-gold-deep">
                                Câu {qIdx + 1}
                              </span>
                              {q.content}
                            </p>
                            <span className="shrink-0 font-mono text-[11px] text-muted">
                              {q.points} điểm
                            </span>
                          </div>
                          {isMulti && (
                            <p className="text-[12px] text-muted">
                              Chọn tất cả đáp án đúng.
                            </p>
                          )}

                          {q.type === 'ESSAY' ? (
                            <textarea
                              rows={4}
                              aria-label={`Câu trả lời câu ${qIdx + 1}`}
                              value={cur.essayText}
                              onChange={(e) =>
                                setAnswers((prev) => ({
                                  ...prev,
                                  [q.id]: {
                                    ...cur,
                                    essayText: e.target.value,
                                  },
                                }))
                              }
                              placeholder="Nhập câu trả lời tự luận của bạn..."
                              className="w-full rounded-xl border border-line bg-white p-3 text-[14px] outline-none focus:border-ink"
                            />
                          ) : (
                            <div className="space-y-1.5">
                              {q.options.map((opt: any) => {
                                const checked = cur.selectedOptionIds.includes(
                                  opt.id,
                                );
                                return (
                                  <label
                                    key={opt.id}
                                    className={`flex cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-2.5 text-[13px] transition-colors focus-within:ring-2 focus-within:ring-gold ${
                                      checked
                                        ? 'border-ink bg-gold-soft font-medium text-ink'
                                        : 'border-line bg-white text-body hover:bg-wash'
                                    }`}
                                  >
                                    <input
                                      type={isMulti ? 'checkbox' : 'radio'}
                                      name={`q-${q.id}`}
                                      checked={checked}
                                      onChange={() =>
                                        toggleOption(q.id, opt.id, isMulti)
                                      }
                                      className="accent-ink"
                                    />
                                    <span>{opt.content}</span>
                                  </label>
                                );
                              })}
                            </div>
                          )}
                        </fieldset>
                      );
                    })}

                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
                      <span className="font-mono text-[12px] text-muted">
                        Đã trả lời{' '}
                        {
                          attempt.quiz.questions.filter(
                            (q: any) =>
                              (answers[q.id]?.selectedOptionIds?.length ?? 0) >
                                0 || !!answers[q.id]?.essayText?.trim(),
                          ).length
                        }
                        /{attempt.quiz.questions.length}
                      </span>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setAttempt(null)}
                          className="btn-secondary px-4 py-2 text-[13px]"
                        >
                          Tạm thoát
                        </button>
                        <button
                          type="button"
                          disabled={quizSubmitting}
                          onClick={handleSubmitQuiz}
                          className="btn-primary px-5 py-2 text-[13px]"
                        >
                          {quizSubmitting ? 'Đang chấm...' : 'Nộp bài kiểm tra'}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </article>
          ) : (
            <Panel>
              <EmptyState
                icon={<BookOpen size={20} />}
                title="Chọn nội dung để bắt đầu"
                description="Chọn một bài học hoặc bài kiểm tra trong cột nội dung khóa học."
              />
            </Panel>
          )}
        </section>
      </div>
    </AppShell>
  );
}
