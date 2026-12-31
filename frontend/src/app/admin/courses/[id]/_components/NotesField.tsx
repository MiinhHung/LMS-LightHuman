'use client';

import React, { useId, useRef, useState } from 'react';
import { LABEL_CLS, OptionalMark } from '@/app/admin/_components/fields';
import { FieldError, inputCls } from '@/app/admin/_components/ui';
import { LessonNotes } from '@/components/course/LessonNotes';
import { Tabs } from '@/components/ui/layout';
import { formatLines, NOTE_FORMATS } from './notes-format';

/** Replaces a range the way typing would, so Ctrl+Z still takes it back. */
function replaceRange(
  box: HTMLTextAreaElement,
  { from, to, text }: { from: number; to: number; text: string },
  onFallback: (value: string) => void,
) {
  box.focus();
  box.setSelectionRange(from, to);
  const command = text ? 'insertText' : 'delete';
  if (document.execCommand(command, false, text)) return;
  box.setRangeText(text, from, to, 'end');
  onFallback(box.value);
}

/**
 * Text in the small line format of `LessonNotes`, with buttons for the line kinds and a preview
 * that looks like the lesson page.
 */
export function NotesField({
  label,
  value,
  onChange,
  optional = false,
  error = '',
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  optional?: boolean;
  error?: string;
}) {
  const id = useId();
  const boxRef = useRef<HTMLTextAreaElement>(null);
  const [view, setView] = useState<'edit' | 'preview'>('edit');
  // A wrong field must be on screen to be corrected
  const isPreview = view === 'preview' && !error;

  const format = (prefix: string) => {
    const box = boxRef.current;
    if (!box) return;
    const selection = { from: box.selectionStart, to: box.selectionEnd };
    replaceRange(box, formatLines(box.value, selection, prefix), onChange);
  };

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={id} className={`${LABEL_CLS} mb-0`}>
          {label}
          {optional && <OptionalMark />}
        </label>
        <Tabs
          label={`Chế độ xem của ${label.toLowerCase()}`}
          value={isPreview ? 'preview' : 'edit'}
          onChange={setView}
          items={[
            { value: 'edit', label: 'Soạn' },
            { value: 'preview', label: 'Xem trước' },
          ]}
        />
      </div>

      {/* Hidden rather than removed: the field keeps its undo history */}
      <div hidden={isPreview}>
        <div className="mb-2 flex flex-wrap gap-1.5">
          {NOTE_FORMATS.map((item) => (
            <button
              key={item.prefix}
              type="button"
              onClick={() => format(item.prefix)}
              className="h-9 rounded-lg border border-line px-3 text-[14px] text-body transition-colors hover:bg-subtle hover:text-ink max-md:h-10"
            >
              {item.label}
            </button>
          ))}
        </div>
        <textarea
          ref={boxRef}
          id={id}
          rows={8}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          className={`${inputCls} field-sizing-content min-h-48 leading-relaxed`}
        />
      </div>

      {isPreview && (
        <div className="min-h-48 rounded-xl border border-line bg-white px-4 py-4">
          {value.trim() ? (
            <LessonNotes text={value} />
          ) : (
            <p className="text-[14px] text-muted">Chưa có nội dung để xem.</p>
          )}
        </div>
      )}
      {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
    </div>
  );
}
