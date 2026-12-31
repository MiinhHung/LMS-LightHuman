/** The line formats that `LessonNotes` understands, as buttons above the notes field. */
export const NOTE_FORMATS = [
  { prefix: '## ', label: 'Tiêu đề' },
  { prefix: '- ', label: 'Gạch đầu dòng' },
  { prefix: '  - ', label: 'Ý con' },
  { prefix: '> Thực hành: ', label: 'Thực hành' },
  { prefix: '! Mục tiêu: ', label: 'Mục tiêu' },
] as const;

const ANY_PREFIX =
  /^(?:## |\s{2,}[-◦] |[-•] |> (?:Thực hành: )?|! (?:Mục tiêu: )?)/;

/**
 * Gives every selected line one format, or takes it away when all of them already have it.
 * Returns the block to replace and its new text.
 */
export function formatLines(
  text: string,
  selection: { from: number; to: number },
  prefix: string,
): { from: number; to: number; text: string } {
  const from = text.lastIndexOf('\n', selection.from - 1) + 1;
  const lineEnd = text.indexOf('\n', selection.to);
  const to = lineEnd < 0 ? text.length : lineEnd;
  const lines = text.slice(from, to).split('\n');

  // Blank lines between paragraphs stay blank; a single empty line gets the prefix to type after
  const targets = lines.length > 1 ? lines.filter((l) => l.trim()) : lines;
  const remove = targets.every((l) => l.startsWith(prefix));
  const next = lines.map((line) => {
    if (!targets.includes(line)) return line;
    return remove
      ? line.slice(prefix.length)
      : prefix + line.replace(ANY_PREFIX, '');
  });
  return { from, to, text: next.join('\n') };
}
