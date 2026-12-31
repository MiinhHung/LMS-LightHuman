import { RoleCode } from '@prisma/client';
import {
  canUpload,
  parseUploadKind,
  uploadLimitMb,
} from '../src/modules/media/media.rules';

describe('parseUploadKind', () => {
  it('defaults to pdf and accepts the known kinds', () => {
    expect(parseUploadKind(undefined)).toBe('pdf');
    expect(parseUploadKind('video')).toBe('video');
    expect(parseUploadKind('submission')).toBe('submission');
  });

  it('refuses anything else, including a repeated query parameter', () => {
    expect(parseUploadKind('exe')).toBeNull();
    expect(parseUploadKind('')).toBeNull();
    expect(parseUploadKind('toString')).toBeNull();
    expect(parseUploadKind(['submission', 'video'])).toBeNull();
  });
});

describe('canUpload', () => {
  it('lets a learner send submissions only', () => {
    expect(canUpload('submission', [RoleCode.LEARNER])).toBe(true);
    expect(canUpload('pdf', [RoleCode.LEARNER])).toBe(false);
    expect(canUpload('video', [RoleCode.LEARNER])).toBe(false);
  });

  it('lets staff send lesson files', () => {
    for (const role of [RoleCode.ADMIN, RoleCode.HR_ADMIN, RoleCode.MENTOR]) {
      expect(canUpload('video', [role])).toBe(true);
    }
  });
});

describe('uploadLimitMb', () => {
  it('has a limit per kind when nothing is configured', () => {
    expect(uploadLimitMb('video', {})).toBe(500);
    expect(uploadLimitMb('pdf', {})).toBe(50);
    expect(uploadLimitMb('submission', {})).toBe(25);
  });

  it('follows the environment and ignores values that are not a size', () => {
    expect(uploadLimitMb('pdf', { MAX_PDF_SIZE_MB: '80' })).toBe(80);
    expect(uploadLimitMb('pdf', { MAX_PDF_SIZE_MB: 'abc' })).toBe(50);
    expect(uploadLimitMb('pdf', { MAX_PDF_SIZE_MB: '-1' })).toBe(50);
  });
});
