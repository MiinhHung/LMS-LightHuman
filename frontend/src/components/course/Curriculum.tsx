'use client';

import React, { useEffect, useState } from 'react';
import { CaretDown, CheckCircle, Circle, Lock } from '@phosphor-icons/react';
import type { OutlineItem, OutlineModule } from './course-outline';
import { useRowInView } from './use-row-in-view';

function StateIcon({ done, locked }: { done: boolean; locked: boolean }) {
  if (done)
    return (
      <CheckCircle
        size={20}
        weight="fill"
        className="mt-px shrink-0 text-success"
        aria-label="Đã xong"
      />
    );
  if (locked)
    return (
      <Lock
        size={20}
        className="mt-px shrink-0 text-muted"
        aria-label="Đang khóa"
      />
    );
  return (
    <Circle
      size={20}
      className="mt-px shrink-0 text-line-strong"
      aria-hidden="true"
    />
  );
}

/**
 * Course contents. Only the module being studied is open; the learner can open others.
 */
export function Curriculum({
  modules,
  current,
  onSelect,
}: {
  modules: OutlineModule[];
  current: OutlineItem | null;
  onSelect: (item: OutlineItem) => void;
}) {
  const [openIds, setOpenIds] = useState<string[]>(
    current ? [current.moduleId] : [],
  );
  const currentRef = useRowInView(current?.id);
  const currentModuleId = current?.moduleId;

  // Moving on to another module folds the one that was just finished.
  useEffect(() => {
    if (currentModuleId) setOpenIds([currentModuleId]);
  }, [currentModuleId]);

  // The reason is spelled out once; every later module is waiting on the same thing.
  const firstLockedId = modules.find((m) => m.locked)?.id;

  const toggle = (id: string) =>
    setOpenIds((ids) =>
      ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id],
    );

  return (
    <ol className="divide-y divide-line">
      {modules.map((mod) => {
        const open = openIds.includes(mod.id);
        return (
          <li key={mod.id}>
            <button
              type="button"
              aria-expanded={open}
              onClick={() => toggle(mod.id)}
              className="flex w-full items-start gap-3 px-4 py-4 text-left transition-colors hover:bg-subtle/60 sm:px-5"
            >
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-semibold leading-snug text-ink">
                  {mod.title}
                </span>
                <span
                  className={`mt-1 flex items-center gap-1.5 text-[13px] ${mod.done ? 'text-success' : 'text-muted'}`}
                >
                  {mod.locked && <Lock size={14} aria-hidden="true" />}
                  {mod.done
                    ? 'Đã hoàn thành'
                    : mod.locked
                      ? mod.id === firstLockedId
                        ? 'Đạt bài kiểm tra phía trên để mở'
                        : 'Chưa mở'
                      : `Đã học ${mod.lessonsDone}/${mod.lessonCount} bài`}
                </span>
              </span>
              <CaretDown
                size={16}
                aria-hidden="true"
                className={`mt-1 shrink-0 text-muted transition-transform ${open ? 'rotate-180' : ''}`}
              />
            </button>

            {open && (
              <ul className="pb-2">
                {mod.items.map((item) => {
                  const active =
                    current?.kind === item.kind && current.id === item.id;
                  return (
                    <li key={`${item.kind}-${item.id}`}>
                      <button
                        ref={active ? currentRef : undefined}
                        type="button"
                        disabled={item.locked}
                        aria-current={active ? 'true' : undefined}
                        onClick={() => onSelect(item)}
                        className={`flex min-h-11 w-full items-start gap-3 px-4 py-2.5 text-left transition-colors disabled:cursor-not-allowed sm:px-5 ${
                          active ? 'bg-gold-soft' : 'enabled:hover:bg-subtle/60'
                        }`}
                      >
                        <StateIcon done={item.done} locked={item.locked} />
                        <span className="min-w-0 flex-1">
                          <span
                            className={`block text-[14px] leading-snug ${
                              active
                                ? 'font-semibold text-ink'
                                : item.locked
                                  ? 'text-muted'
                                  : 'text-body'
                            }`}
                          >
                            {item.title}
                          </span>
                          <span className="mt-0.5 block text-[13px] text-muted">
                            {item.meta}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </li>
        );
      })}
    </ol>
  );
}
