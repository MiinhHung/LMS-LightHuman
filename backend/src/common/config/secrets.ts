/**
 * JWT secrets. In production the env vars are mandatory: a hard-coded fallback would let
 * anyone who has read this source code forge access tokens and signed media URLs.
 * Outside production a fixed dev secret is used so local setup still works without config.
 */
const DEV_ACCESS_SECRET = 'dev-access-secret-lighthuman-lms-change-in-prod';
const DEV_REFRESH_SECRET = 'dev-refresh-secret-lighthuman-lms-change-in-prod';
const MIN_SECRET_LENGTH = 32;

function readSecret(name: string, devFallback: string): string {
  const value = process.env[name];
  if (process.env.NODE_ENV === 'production') {
    if (!value || value.length < MIN_SECRET_LENGTH) {
      throw new Error(
        `${name} phải được cấu hình (tối thiểu ${MIN_SECRET_LENGTH} ký tự) khi chạy NODE_ENV=production.`,
      );
    }
    if (value === devFallback) {
      throw new Error(
        `${name} đang dùng giá trị mặc định cho môi trường dev. Hãy đặt secret riêng.`,
      );
    }
    return value;
  }
  return value || devFallback;
}

export function getJwtAccessSecret(): string {
  return readSecret('JWT_ACCESS_SECRET', DEV_ACCESS_SECRET);
}

export function getJwtRefreshSecret(): string {
  return readSecret('JWT_REFRESH_SECRET', DEV_REFRESH_SECRET);
}

/** Call once at startup so a misconfigured production deploy fails immediately. */
export function assertSecretsConfigured(): void {
  getJwtAccessSecret();
  getJwtRefreshSecret();
}
