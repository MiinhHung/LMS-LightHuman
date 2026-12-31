import React from 'react';
import { Info, PencilSimpleLine, Target } from '@phosphor-icons/react';

/**
 * Renders lesson notes written in a tiny line-based format:
 *   ## Heading
 *   - bullet
 *     - sub-bullet (2-space indent)
 *   > Thực hành: callout (practice / note)
 *   ! Mục tiêu: objective line
 *   anything else -> paragraph
 * Plain one-line descriptions render as a single paragraph.
 */
type Block =
  | { kind: 'h'; text: string }
  | { kind: 'p'; text: string }
  | { kind: 'callout'; text: string }
  | { kind: 'goal'; text: string }
  | { kind: 'list'; items: { text: string; children: string[] }[] };

function parse(text: string): Block[] {
  const blocks: Block[] = [];
  for (const raw of text.split(/\r?\n/)) {
    if (!raw.trim()) continue;
    const sub = raw.match(/^\s{2,}[-◦]\s+(.*)$/);
    const top = raw.match(/^[-•]\s+(.*)$/);
    const last = blocks[blocks.length - 1];
    if (sub && last?.kind === 'list' && last.items.length > 0) {
      last.items[last.items.length - 1].children.push(sub[1]);
    } else if (top || sub) {
      const t = (top ?? sub)![1];
      if (last?.kind === 'list') last.items.push({ text: t, children: [] });
      else blocks.push({ kind: 'list', items: [{ text: t, children: [] }] });
    } else if (raw.startsWith('## ')) {
      blocks.push({ kind: 'h', text: raw.slice(3).trim() });
    } else if (raw.startsWith('> ')) {
      blocks.push({ kind: 'callout', text: raw.slice(2).trim() });
    } else if (raw.startsWith('! ')) {
      blocks.push({ kind: 'goal', text: raw.slice(2).trim() });
    } else {
      blocks.push({ kind: 'p', text: raw.trim() });
    }
  }
  return blocks;
}

/** "Thực hành: Nhận 5 JD…" -> the label becomes the box title, the rest its text. */
function splitLabel(text: string, fallback: string) {
  const m = text.match(/^([^:]{2,24}):\s*(.+)$/);
  return m
    ? { label: m[1], body: m[2].charAt(0).toUpperCase() + m[2].slice(1) }
    : { label: fallback, body: text };
}

function NoteBox({
  icon,
  label,
  className,
  children,
}: {
  icon: React.ReactNode;
  label: string;
  className: string;
  children: React.ReactNode;
}) {
  return (
    <div className={`flex gap-3 rounded-xl px-4 py-4 sm:px-5 ${className}`}>
      <span aria-hidden="true" className="mt-0.5 shrink-0 text-navy">
        {icon}
      </span>
      <div className="min-w-0">
        <p className="text-[15px] font-semibold text-ink">{label}</p>
        <p className="mt-1 text-[16px] leading-[1.65]">{children}</p>
      </div>
    </div>
  );
}

export function LessonNotes({ text }: { text: string }) {
  const blocks = parse(text);
  return (
    <div className="max-w-[66ch] space-y-5 text-[17px] leading-[1.7] text-body">
      {blocks.map((b, i) => {
        switch (b.kind) {
          case 'h':
            return (
              <h2
                key={i}
                className="type-display pt-5 text-[22px] leading-snug first:pt-0"
              >
                {b.text}
              </h2>
            );
          case 'goal': {
            const { label, body } = splitLabel(b.text, 'Mục tiêu');
            return (
              <NoteBox
                key={i}
                icon={<Target size={20} />}
                label={label}
                className="bg-paper"
              >
                {body}
              </NoteBox>
            );
          }
          case 'callout': {
            const { label, body } = splitLabel(b.text, 'Ghi chú');
            return (
              <NoteBox
                key={i}
                icon={
                  /^thực hành/i.test(label) ? (
                    <PencilSimpleLine size={20} />
                  ) : (
                    <Info size={20} />
                  )
                }
                label={label}
                className="border border-line-strong"
              >
                {body}
              </NoteBox>
            );
          }
          case 'list':
            return (
              <ul
                key={i}
                className="list-disc space-y-2 pl-5 marker:text-muted"
              >
                {b.items.map((it, j) => (
                  <li key={j} className="pl-1">
                    {it.text}
                    {it.children.length > 0 && (
                      <ul className="mt-2 list-[circle] space-y-1.5 pl-5 text-[16px] marker:text-muted">
                        {it.children.map((c, k) => (
                          <li key={k} className="pl-1">
                            {c}
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                ))}
              </ul>
            );
          default:
            return <p key={i}>{b.text}</p>;
        }
      })}
    </div>
  );
}
