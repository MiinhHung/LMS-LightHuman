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

export function scoreProblem(
  score: number | null | undefined,
  maxScore: number,
): string | null {
  if (score === null || score === undefined) return null;
  return score >= 0 && score <= maxScore
    ? null
    : `Điểm phải từ 0 đến ${maxScore}`;
}

/** Why a learner may not hand in practice work; the same courses the course page opens. */
export function practiceAccessProblem(
  module: {
    isArchived: boolean;
    course: { status: string; isMandatory: boolean };
  },
  assigned: boolean,
): string | null {
  if (module.isArchived) return 'Bài thực hành không còn được sử dụng';
  if (module.course.status !== 'PUBLISHED')
    return 'Khóa học chưa được xuất bản';
  return module.course.isMandatory && !assigned
    ? 'Bạn chưa được giao khóa học chứa bài thực hành này'
    : null;
}
