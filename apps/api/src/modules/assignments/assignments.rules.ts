/**
 * Normalises a list of allowed file extensions to the stored form: lower case,
 * leading dot, no blanks or duplicates. Accepts "pdf", ".PDF", " .docx ".
 */
export function normalizeFileTypes(
  types: string[] | null | undefined,
): string[] {
  const out: string[] = [];
  for (const raw of types ?? []) {
    const t = raw.trim().toLowerCase().replace(/^\.+/, '');
    if (!t) continue;
    const ext = `.${t}`;
    if (!out.includes(ext)) out.push(ext);
  }
  return out;
}

/** Parses an optional due date. Empty/null clears it; an invalid string returns 'invalid'. */
export function parseDueDate(
  value: string | null | undefined,
): Date | null | 'invalid' {
  if (value === null || value === undefined || value.trim() === '') return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? 'invalid' : d;
}
