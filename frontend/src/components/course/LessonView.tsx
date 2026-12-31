'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowSquareOut,
  BookOpen,
  CheckCircle,
  Clock,
  DownloadSimple,
} from '@phosphor-icons/react';
import { EmptyState } from '@/components/ui/layout';
import { apiFetch } from '@/lib/api';
import { isLessonDone, lessonTitle } from './course-outline';
import { readVideoLink } from './video-link';
import { LearnArticle, LearnError } from './LearnArticle';
import { LearnFooter, type LearnNav } from './LearnFooter';
import { LessonNotes } from './LessonNotes';
import { playedSeconds } from './watch-time';

const HEARTBEAT_SECONDS = 5;

/**
 * One lesson: video or document when there is a file, then the notes.
 * Mount with key={lesson.id}; all state here belongs to a single lesson.
 */
export function LessonView({
  lesson,
  nav,
  reload,
}: {
  lesson: any;
  nav: LearnNav;
  reload: () => Promise<unknown>;
}) {
  const progress = lesson.progresses?.[0];
  const done = isLessonDone(lesson);
  const isVideo = lesson.type === 'VIDEO';

  // A pasted address is played by its own site, by our player, or opened in a new tab
  const link =
    isVideo && !lesson.mediaAssetId && lesson.externalVideoUrl
      ? readVideoLink(lesson.externalVideoUrl)
      : null;

  const [mediaUrl, setMediaUrl] = useState<string>(() => {
    if (lesson.mediaAssetId) return '';
    if (!isVideo) return lesson.externalVideoUrl || '';
    return link?.kind === 'file' ? link.url : '';
  });
  const [isBroken, setIsBroken] = useState(false);
  const [mediaLoading, setMediaLoading] = useState(
    Boolean(lesson.mediaAssetId),
  );
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [watchedPct, setWatchedPct] = useState<number>(
    progress?.watchedPercent || 0,
  );

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const watchedRef = useRef<number>(progress?.watchedSeconds || 0);
  const completedRef = useRef(done);
  // Where the video was at its previous timeupdate
  const positionRef = useRef(0);

  useEffect(() => {
    let alive = true;
    if (lesson.mediaAssetId) {
      apiFetch<{ url: string }>(`/media/${lesson.mediaAssetId}/signed-url`)
        .then((res) => alive && setMediaUrl(res.url))
        .catch(
          (err: any) =>
            alive &&
            setError(
              err.message || 'Không tải được tệp của bài học. Hãy thử lại.',
            ),
        )
        .finally(() => alive && setMediaLoading(false));
    }
    if (lesson.type === 'PDF') {
      apiFetch(`/progress/lessons/${lesson.id}/pdf-open`, { method: 'POST' })
        .then(() => reload())
        .catch(() => {});
    }
    return () => {
      alive = false;
    };
    // Runs once per lesson: the component is keyed by lesson id.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const sendVideoProgress = useCallback(
    async (watchedSeconds: number, position: number, duration?: number) => {
      try {
        const saved = await apiFetch<{
          status: string;
          watchedPercent: number;
          watchedSeconds: number;
        }>(`/progress/lessons/${lesson.id}/video`, {
          method: 'POST',
          body: JSON.stringify({
            watchedSeconds,
            lastPositionSeconds: position,
            durationSeconds: duration,
          }),
        });
        if (typeof saved?.watchedPercent === 'number') {
          setWatchedPct(saved.watchedPercent);
        }
        // The course was loaded before this visit, so the server may already hold more
        if (typeof saved?.watchedSeconds === 'number') {
          watchedRef.current = Math.max(
            watchedRef.current,
            saved.watchedSeconds,
          );
        }
        // Reload the course only when the lesson flips to completed (it may unlock the quiz),
        // not on every heartbeat.
        if (saved?.status === 'COMPLETED' && !completedRef.current) {
          completedRef.current = true;
          await reload();
        }
      } catch {
        // Background heartbeat: the next one retries.
      }
    },
    [lesson.id, reload],
  );

  // Heartbeat while the video plays
  useEffect(() => {
    if (!isVideo) return;
    const timer = setInterval(() => {
      const v = videoRef.current;
      if (!v || v.paused || v.ended) return;
      sendVideoProgress(
        watchedRef.current,
        v.currentTime,
        Number.isFinite(v.duration) ? v.duration : undefined,
      );
    }, HEARTBEAT_SECONDS * 1000);
    return () => clearInterval(timer);
  }, [isVideo, sendVideoProgress]);

  const markDone = async () => {
    setSaving(true);
    setError('');
    try {
      await apiFetch(`/progress/lessons/${lesson.id}/confirm`, {
        method: 'POST',
      });
      await reload();
    } catch (err: any) {
      setError(err.message || 'Chưa lưu được. Hãy bấm lại sau vài giây.');
    } finally {
      setSaving(false);
    }
  };

  // A lesson with a video our player can open completes by watching it; everything else by
  // confirming. An uploaded file that fails to play must not turn into a button that skips it.
  const completesByWatching =
    isVideo && Boolean(lesson.mediaAssetId || (mediaUrl && !isBroken));
  const openInTab =
    link?.kind === 'link' || (link?.kind === 'file' && isBroken)
      ? link.url
      : '';
  const isEmpty = !mediaLoading && !mediaUrl && !link && !lesson.description;

  return (
    <>
      <LearnArticle
        title={lessonTitle(lesson)}
        facts={
          <>
            {lesson.estimatedMinutes > 0 && (
              <span className="inline-flex items-center gap-1.5">
                <Clock size={18} aria-hidden="true" />
                Khoảng {lesson.estimatedMinutes} phút
              </span>
            )}
            {!lesson.isMandatory && <span>Không bắt buộc</span>}
          </>
        }
      >
        {error && <LearnError>{error}</LearnError>}

        {mediaLoading && (
          <div
            role="status"
            aria-label="Đang tải nội dung bài học"
            className="mb-8 aspect-video w-full animate-pulse rounded-xl bg-subtle"
          />
        )}

        {link?.kind === 'embed' && (
          <iframe
            src={link.url}
            title={`Video: ${lessonTitle(lesson)}`}
            allow="encrypted-media; fullscreen; picture-in-picture"
            referrerPolicy="strict-origin-when-cross-origin"
            className="mb-8 aspect-video w-full rounded-xl border-0 bg-navy-deep"
          />
        )}

        {openInTab && (
          <div className="mb-8 rounded-xl border border-line bg-white px-5 py-5">
            <p className="text-[15px] text-body">
              Video này mở ở trang khác. Xem xong, bạn quay lại đánh dấu hoàn
              thành.
            </p>
            <a
              href={openInTab}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-secondary mt-3 inline-flex h-11 items-center gap-2 px-5 text-[15px]"
            >
              <ArrowSquareOut size={18} aria-hidden="true" />
              Mở video
            </a>
          </div>
        )}

        {isBroken && lesson.mediaAssetId && (
          <LearnError>
            Trình duyệt chưa phát được video này. Hãy tải lại trang hoặc thử
            trình duyệt khác.
          </LearnError>
        )}

        {isVideo && mediaUrl && !openInTab && (
          <video
            onError={() => setIsBroken(true)}
            ref={videoRef}
            src={mediaUrl}
            controls
            className="mb-8 aspect-video w-full rounded-xl bg-navy-deep"
            onLoadedMetadata={() => {
              const position = progress?.lastPositionSeconds || 0;
              if (videoRef.current && position > 0) {
                videoRef.current.currentTime = position;
              }
            }}
            onTimeUpdate={(e) => {
              const v = e.currentTarget;
              watchedRef.current += playedSeconds(
                positionRef.current,
                v.currentTime,
                v.playbackRate,
              );
              positionRef.current = v.currentTime;
            }}
            onSeeking={(e) => {
              // A seek is not watching, however short: dragging the bar steps through many
              positionRef.current = e.currentTarget.currentTime;
            }}
            onPause={(e) => {
              const v = e.currentTarget;
              sendVideoProgress(
                watchedRef.current,
                v.currentTime,
                Number.isFinite(v.duration) ? v.duration : undefined,
              );
            }}
            onEnded={(e) => {
              const v = e.currentTarget;
              const duration = Number.isFinite(v.duration)
                ? v.duration
                : lesson.estimatedMinutes * 60;
              sendVideoProgress(duration, duration, duration);
            }}
          />
        )}

        {lesson.description && <LessonNotes text={lesson.description} />}

        {!isVideo && mediaUrl && (
          <section className="mt-8">
            <iframe
              src={mediaUrl}
              title={`Tài liệu: ${lessonTitle(lesson)}`}
              className="h-[75vh] min-h-[480px] w-full rounded-xl border border-line bg-white"
            />
            {lesson.allowDownload && (
              <a
                href={mediaUrl}
                target="_blank"
                rel="noreferrer"
                className="btn-secondary mt-3 inline-flex h-11 items-center gap-2 px-5 text-[15px]"
              >
                <DownloadSimple size={18} aria-hidden="true" />
                Mở tài liệu trong tab mới
              </a>
            )}
          </section>
        )}

        {isEmpty && (
          <EmptyState
            icon={<BookOpen size={20} />}
            title="Bài học này chưa có nội dung"
            description="Người phụ trách khóa học chưa đăng nội dung. Bạn có thể học bài khác trước."
          />
        )}
      </LearnArticle>

      <LearnFooter nav={nav} nextIsPrimary={done}>
        {done ? (
          <span
            role="status"
            className="inline-flex items-center gap-1.5 font-medium text-success"
          >
            <CheckCircle size={20} weight="fill" aria-hidden="true" />
            Đã hoàn thành
          </span>
        ) : completesByWatching ? (
          <span className="flex items-center gap-3">
            <span className="whitespace-nowrap">
              Đã xem {Math.round(watchedPct)}%
            </span>
            <span className="progress-rail hidden w-28 sm:block">
              <span
                className="progress-fill block"
                style={{ width: `${watchedPct}%` }}
              />
            </span>
          </span>
        ) : (
          <button
            type="button"
            disabled={saving}
            onClick={markDone}
            className="btn-primary h-11 whitespace-nowrap px-5 text-[15px]"
          >
            {saving ? 'Đang lưu' : 'Đánh dấu hoàn thành'}
          </button>
        )}
      </LearnFooter>
    </>
  );
}
