/**
 * File kinds a practice assignment can ask for. The upload endpoint accepts these and no others,
 * up to 25 MB (`ALLOWED_DOC_MIMES` in the backend's media.service.ts).
 */
export const FILE_KINDS = [
  { value: 'pdf', label: 'PDF', extensions: ['.pdf'] },
  { value: 'word', label: 'Word', extensions: ['.doc', '.docx'] },
  { value: 'excel', label: 'Excel', extensions: ['.xls', '.xlsx'] },
  {
    value: 'image',
    label: 'Ảnh',
    extensions: ['.png', '.jpg', '.jpeg', '.webp'],
  },
] as const;

export type FileKind = (typeof FILE_KINDS)[number]['value'];

export const MAX_SUBMISSION_MB = 25;

/** Kinds named by a stored list such as ['.pdf', '.docx']; an empty list means any kind. */
export function fileKinds(allowedFileTypes: string[] | undefined): FileKind[] {
  const listed = FILE_KINDS.filter((kind) =>
    kind.extensions.some((ext) => allowedFileTypes?.includes(ext)),
  );
  return (listed.length > 0 ? listed : FILE_KINDS).map((kind) => kind.value);
}

export function kindExtensions(kinds: FileKind[]): string[] {
  return FILE_KINDS.filter((kind) => kinds.includes(kind.value)).flatMap(
    (kind) => [...kind.extensions],
  );
}

/** "PDF, Word hoặc Ảnh" */
export function kindNames(kinds: FileKind[]): string {
  const names: string[] = FILE_KINDS.filter((kind) =>
    kinds.includes(kind.value),
  ).map((kind) => kind.label);
  return names.length > 1
    ? `${names.slice(0, -1).join(', ')} hoặc ${names[names.length - 1]}`
    : names.join('');
}
