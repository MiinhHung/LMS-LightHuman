import { RoleCode } from '@prisma/client';

const UPLOAD_LIMITS = {
  video: { env: 'MAX_VIDEO_SIZE_MB', defaultMb: 500 },
  pdf: { env: 'MAX_PDF_SIZE_MB', defaultMb: 50 },
  submission: { env: 'MAX_SUBMISSION_SIZE_MB', defaultMb: 25 },
} as const;

export type UploadKind = keyof typeof UPLOAD_LIMITS;

/** Reads the `kind` query parameter; null when it is not a kind we accept. */
export function parseUploadKind(value: unknown): UploadKind | null {
  if (value === undefined) return 'pdf';
  return typeof value === 'string' && Object.hasOwn(UPLOAD_LIMITS, value)
    ? (value as UploadKind)
    : null;
}

/** Lesson files are for staff; learners only send their submissions. */
export function canUpload(kind: UploadKind, roles: RoleCode[]): boolean {
  return (
    kind === 'submission' ||
    roles.includes(RoleCode.ADMIN) ||
    roles.includes(RoleCode.HR_ADMIN) ||
    roles.includes(RoleCode.MENTOR)
  );
}

export function uploadLimitMb(
  kind: UploadKind,
  env: Record<string, string | undefined> = process.env,
): number {
  const { env: name, defaultMb } = UPLOAD_LIMITS[kind];
  const configured = Number(env[name]);
  return configured > 0 ? configured : defaultMb;
}

/** Multer hands over the UTF-8 bytes of a file name as latin1, which garbles Vietnamese. */
export function decodeFileName(name: string): string {
  // A character above U+00FF means the name was already decoded
  if ([...name].some((c) => c.codePointAt(0)! > 0xff)) return name;
  const decoded = Buffer.from(name, 'latin1').toString('utf8');
  return decoded.includes('\uFFFD') ? name : decoded;
}

/** The content of the first box of this type among the boxes of an MP4/MOV buffer. */
function findBox(data: Buffer, type: string): Buffer | null {
  let at = 0;
  while (at + 8 <= data.length) {
    let size = data.readUInt32BE(at);
    let head = 8;
    if (size === 1 && at + 16 <= data.length) {
      size = Number(data.readBigUInt64BE(at + 8));
      head = 16;
    } else if (size === 0) {
      size = data.length - at;
    }
    if (size < head) return null;
    if (data.toString('latin1', at + 4, at + 8) === type) {
      return data.subarray(at + head, at + size);
    }
    at += size;
  }
  return null;
}

/** Length of an MP4 or MOV file from its movie header; null when it cannot be read. */
export function mp4DurationSeconds(file: Buffer): number | null {
  const header = findBox(findBox(file, 'moov') ?? Buffer.alloc(0), 'mvhd');
  if (!header || header.length < 20) return null;
  const long = header[0] === 1;
  if (long && header.length < 32) return null;
  const timescale = header.readUInt32BE(long ? 20 : 12);
  const length = long
    ? Number(header.readBigUInt64BE(24))
    : header.readUInt32BE(16);
  if (!timescale || !length || length === 0xffffffff) return null;
  return Math.max(1, Math.round(length / timescale));
}
