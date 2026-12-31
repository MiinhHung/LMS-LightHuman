import { randomBytes } from 'crypto';

/** The title without Vietnamese marks, with a suffix so two equal titles get different slugs. */
export function makeSlug(
  title: string,
  suffix = randomBytes(4).toString('hex'),
): string {
  const base = title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  return `${base}-${suffix}`;
}
