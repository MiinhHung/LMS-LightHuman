'use client';

import React, { useEffect, useState } from 'react';
import {
  Archive,
  CaretDown,
  FileText,
  Gear,
  Info,
  ListChecks,
  PencilSimpleLine,
  PlayCircle,
  Plus,
} from '@phosphor-icons/react';
import { useRowInView } from '@/components/course/use-row-in-view';
import {
  COURSE_KEY,
  isUnsaved,
  moduleFacts,
  moduleOf,
  moduleRows,
  NEW_MODULE_KEY,
  newKey,
  partKey,
  targetQuery,
  type ModuleData,
  type OutlineRow,
  type Target,
} from './course-editor';
import type { EditorCtx } from './use-course-editor';

const ROW_ICON: Record<OutlineRow['icon'], typeof Info> = {
  video: PlayCircle,
  document: FileText,
  practice: PencilSimpleLine,
  quiz: ListChecks,
};

interface Selection {
  ctx: EditorCtx;
  /** address of the open part */
  openQuery: string;
  openRef: React.RefObject<HTMLButtonElement | null>;
}

function Row({
  selection: { ctx, openQuery, openRef },
  target,
  Icon,
  title,
  facts = '',
  missing = '',
  draftKey,
}: {
  selection: Selection;
  target: Target;
  Icon: typeof Info;
  title: string;
  facts?: string;
  missing?: string;
  draftKey?: string;
}) {
  const query = targetQuery(target);
  const isOpen = query === openQuery;
  const isUploading = draftKey && ctx.uploads[draftKey]?.error === '';
  const note = isUploading
    ? 'Đang tải tệp'
    : draftKey && isUnsaved(ctx.drafts, draftKey)
      ? 'Chưa lưu'
      : '';
  return (
    <button
      ref={isOpen ? openRef : undefined}
      type="button"
      data-target={query}
      aria-current={isOpen ? 'true' : undefined}
      onClick={() => ctx.go(target)}
      className={`flex min-h-11 w-full scroll-my-24 items-start gap-3 px-4 py-2.5 text-left transition-colors focus-visible:-outline-offset-2 sm:px-5 ${
        isOpen ? 'xl:bg-gold-soft' : 'hover:bg-subtle/60'
      }`}
    >
      <Icon
        size={20}
        aria-hidden="true"
        className="mt-px shrink-0 text-muted"
      />
      <span className="min-w-0 flex-1">
        <span
          className={`block text-[14px] leading-snug ${isOpen ? 'font-semibold text-ink' : 'text-body'}`}
        >
          {title}
        </span>
        {facts && (
          <span className="mt-0.5 block text-[14px] text-muted">{facts}</span>
        )}
        {missing && (
          <span className="mt-0.5 block text-[14px] text-warn">{missing}</span>
        )}
      </span>
      {note && (
        <span className="shrink-0 text-[14px] font-medium text-navy">
          {note}
        </span>
      )}
    </button>
  );
}

function ModuleItem({
  selection,
  mod,
  isOpen,
  onToggle,
}: {
  selection: Selection;
  mod: ModuleData;
  isOpen: boolean;
  onToggle: () => void;
}) {
  const { drafts } = selection.ctx;
  const rows = moduleRows(mod);
  const { facts, missing } = moduleFacts(mod, rows);
  const newKeys = [newKey('lesson', mod.id), newKey('assignment', mod.id)];
  const hasDraft = [
    partKey('module', mod.id),
    ...newKeys,
    ...rows.map((r) => partKey(r.kind, r.id)),
  ].some((key) => isUnsaved(drafts, key));

  return (
    <li>
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={onToggle}
        className="flex w-full items-start gap-3 px-4 py-3.5 text-left transition-colors hover:bg-subtle/60 focus-visible:-outline-offset-2 sm:px-5"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold leading-snug text-ink">
            {mod.title}
          </span>
          <span className="mt-0.5 block text-[14px] text-muted">{facts}</span>
          {missing && (
            <span className="block text-[14px] text-warn">{missing}</span>
          )}
        </span>
        {hasDraft && !isOpen && (
          <span className="shrink-0 text-[14px] font-medium text-navy">
            Chưa lưu
          </span>
        )}
        <CaretDown
          size={16}
          aria-hidden="true"
          className={`mt-1 shrink-0 text-muted transition-transform motion-reduce:transition-none ${isOpen ? 'rotate-180' : ''}`}
        />
      </button>
      {isOpen && (
        <ul className="pb-2">
          <li>
            <Row
              selection={selection}
              target={{ kind: 'module', id: mod.id }}
              Icon={Gear}
              title="Cài đặt module"
              draftKey={partKey('module', mod.id)}
            />
          </li>
          {rows.map((row) => (
            <li key={`${row.kind}-${row.id}`}>
              <Row
                selection={selection}
                target={{ kind: row.kind, id: row.id }}
                Icon={ROW_ICON[row.icon]}
                title={row.title}
                facts={row.facts}
                missing={row.missing}
                draftKey={partKey(row.kind, row.id)}
              />
            </li>
          ))}
          <li>
            <Row
              selection={selection}
              target={{ kind: 'add', moduleId: mod.id }}
              Icon={Plus}
              title="Thêm nội dung"
              draftKey={newKeys.find((key) => isUnsaved(drafts, key))}
            />
          </li>
        </ul>
      )}
    </li>
  );
}

/** The course as a table of contents; every row opens that part on the right. */
export function EditorOutline({
  ctx,
  target,
}: {
  ctx: EditorCtx;
  target: Target | null;
}) {
  const { course } = ctx;
  const openModuleId = target ? moduleOf(course, target)?.id : undefined;
  const [unfolded, setUnfolded] = useState<string[]>(() => {
    const first = openModuleId ?? course.modules[0]?.id;
    return first ? [first] : [];
  });
  useEffect(() => {
    if (!openModuleId) return;
    setUnfolded((ids) =>
      ids.includes(openModuleId) ? ids : [...ids, openModuleId],
    );
  }, [openModuleId]);

  // "Adding a lesson" belongs to the row "Thêm nội dung"
  const openQuery = targetQuery(
    target?.kind === 'add'
      ? { kind: 'add', moduleId: target.moduleId }
      : target,
  );
  const openRef = useRowInView(openQuery);
  const selection: Selection = { ctx, openQuery, openRef };

  const toggle = (id: string) =>
    setUnfolded((ids) =>
      ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id],
    );

  return (
    <nav
      aria-label="Mục lục khóa học"
      data-curriculum-scroll
      className="min-h-0 py-1 xl:overflow-y-auto"
    >
      <Row
        selection={selection}
        target={{ kind: 'course' }}
        Icon={Info}
        title="Thông tin khóa học"
        draftKey={COURSE_KEY}
      />
      <ol className="my-1 divide-y divide-line border-y border-line">
        {course.modules.map((mod) => (
          <ModuleItem
            key={mod.id}
            selection={selection}
            mod={mod}
            isOpen={unfolded.includes(mod.id)}
            onToggle={() => toggle(mod.id)}
          />
        ))}
      </ol>
      {course.modules.length === 0 && (
        <p className="px-4 py-3 text-[14px] text-muted sm:px-5">
          Khóa học chưa có module nào.
        </p>
      )}
      <Row
        selection={selection}
        target={{ kind: 'new-module' }}
        Icon={Plus}
        title="Thêm module"
        draftKey={NEW_MODULE_KEY}
      />
      <Row
        selection={selection}
        target={{ kind: 'archived' }}
        Icon={Archive}
        title="Đã lưu trữ"
      />
    </nav>
  );
}
