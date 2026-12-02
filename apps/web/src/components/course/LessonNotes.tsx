import React from 'react';
import { Lightbulb, Target } from '@phosphor-icons/react';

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

/** Bold the "Label:" prefix of a callout line, e.g. "Thực hành: …". */
function withLabel(text: string) {
  const m = text.match(/^([^:]{2,24}):\s*(.*)$/);
  if (!m) return text;
  return (
    <>
      <strong className="font-semibold text-ink">{m[1]}:</strong> {m[2]}
    </>
  );
}

export function LessonNotes({ text }: { text: string }) {
  const blocks = parse(text);
  return (
    <div className="max-w-[68ch] space-y-4 text-[15px] leading-relaxed text-body">
      {blocks.map((b, i) => {
        switch (b.kind) {
          case 'h':
            return (
              <h3
                key={i}
                className="pt-2 text-[17px] font-semibold text-ink first:pt-0"
              >
                {b.text}
              </h3>
            );
          case 'goal':
            return (
              <p key={i} className="flex gap-2.5 rounded-xl bg-paper px-4 py-3">
                <Target size={18} className="mt-0.5 shrink-0 text-navy" />
                <span>{withLabel(b.text)}</span>
              </p>
            );
          case 'callout':
            return (
              <p
                key={i}
                className="flex gap-2.5 rounded-xl border border-gold/40 bg-gold-soft px-4 py-3"
              >
                <Lightbulb
                  size={18}
                  className="mt-0.5 shrink-0 text-gold-deep"
                />
                <span>{withLabel(b.text)}</span>
              </p>
            );
          case 'list':
            return (
              <ul key={i} className="space-y-1.5">
                {b.items.map((it, j) => (
                  <li key={j} className="relative pl-5">
                    <span
                      aria-hidden="true"
                      className="absolute left-1 top-[0.7em] h-1.5 w-1.5 rounded-full bg-gold"
                    />
                    {it.text}
                    {it.children.length > 0 && (
                      <ul className="mt-1.5 space-y-1 text-muted">
                        {it.children.map((c, k) => (
                          <li key={k} className="relative pl-4">
                            <span
                              aria-hidden="true"
                              className="absolute left-0.5 top-[0.75em] h-1 w-1 rounded-full bg-line-strong"
                            />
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
