const API_URL = (
  process.env.NEXT_PUBLIC_API_URL ||
  (process.env.NODE_ENV === 'production'
    ? 'https://lms-lighthuman-api.onrender.com/api'
    : 'http://localhost:4000/api')
).replace(/\/+$/, '');

const ACCESS_TOKEN_KEY = 'lh_lms_access_token';
const REFRESH_TOKEN_KEY = 'lh_lms_refresh_token';

export function getStoredTokens() {
  if (typeof window === 'undefined')
    return { accessToken: null, refreshToken: null };
  return {
    accessToken: localStorage.getItem(ACCESS_TOKEN_KEY),
    refreshToken: localStorage.getItem(REFRESH_TOKEN_KEY),
  };
}

export function setStoredTokens(accessToken: string, refreshToken?: string) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
  if (refreshToken) {
    localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
  }
}

export function clearStoredTokens() {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(ACCESS_TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

const NETWORK_ERROR =
  'Không kết nối được máy chủ. Hãy kiểm tra mạng rồi thử lại.';

const SERVER_ERROR = 'Máy chủ đang gặp lỗi. Hãy thử lại sau ít phút.';

/**
 * The line shown to people, never a status code. The API writes its own messages in
 * Vietnamese, so a single line without accents ("Unauthorized", "Cannot GET /api/x")
 * is NestJS's own text and is replaced.
 */
function failureText(
  status: number,
  body: any,
  fallback = 'Chưa thực hiện được. Hãy thử lại.',
): string {
  if (status >= 500) return SERVER_ERROR;
  const message = body?.message;
  if (Array.isArray(message)) return message.join(', ');
  if (typeof message === 'string' && /[^\x00-\x7F]/.test(message)) {
    return message;
  }
  return status === 401
    ? 'Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.'
    : fallback;
}

/** Only ApiError carries text written for users; anything else gets the fallback. */
export function errorMessage(error: unknown, fallback: string): string {
  return error instanceof ApiError ? error.message : fallback;
}

/** fetch() rejects with the browser's own English text when the server is out of reach. */
async function request(path: string, init?: RequestInit): Promise<Response> {
  try {
    return await fetch(`${API_URL}${path}`, init);
  } catch (error) {
    if (error instanceof TypeError) throw new ApiError(NETWORK_ERROR, 0);
    throw error;
  }
}

let refreshInFlight: Promise<string | null> | null = null;

/** Web Locks only exist on https and localhost. */
async function withRefreshLock(
  task: () => Promise<string | null>,
): Promise<string | null> {
  return typeof navigator !== 'undefined' && navigator.locks
    ? await navigator.locks.request('lh-lms-refresh', task)
    : await task();
}

/**
 * The API rotates refresh tokens: each one works once. Requests that hit a 401
 * at the same time must share a single refresh, or the later ones would send a
 * token that has just been revoked. The lock makes other tabs wait for it too.
 */
function tryRefreshToken(rejected: string | null): Promise<string | null> {
  refreshInFlight ??= withRefreshLock(() => requestNewTokens(rejected)).finally(
    () => {
      refreshInFlight = null;
    },
  );
  return refreshInFlight;
}

/**
 * Null means the session is over. A server or network failure throws instead,
 * so callers do not mistake an outage for a rejected session.
 */
async function requestNewTokens(
  rejected: string | null,
): Promise<string | null> {
  const { accessToken, refreshToken } = getStoredTokens();
  // Another tab renewed the session while this request was on its way
  if (accessToken && accessToken !== rejected) return accessToken;
  if (!refreshToken) return null;
  const res = await request('/auth/refresh', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken }),
  });
  if (res.status >= 500) {
    throw new ApiError(SERVER_ERROR, res.status);
  }
  if (!res.ok) {
    // Without the lock, another tab may have used the same token a moment earlier
    const latest = getStoredTokens();
    return latest.refreshToken && latest.refreshToken !== refreshToken
      ? latest.accessToken
      : null;
  }
  const data = await res.json();
  if (!data.accessToken) return null;
  setStoredTokens(data.accessToken, data.refreshToken);
  return data.accessToken;
}

/** Ends the session on the server too, or its refresh token would keep working for days. */
export async function endSession(): Promise<void> {
  // Reads the tokens on every try: a refresh in between replaces both
  const send = () => {
    const { accessToken, refreshToken } = getStoredTokens();
    return request('/auth/logout', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ refreshToken }),
      signal: AbortSignal.timeout(5000),
    });
  };
  try {
    const { accessToken, refreshToken } = getStoredTokens();
    if (!refreshToken) return;
    const res = await send();
    if (res.status === 401 && (await tryRefreshToken(accessToken))) {
      await send();
    }
  } catch {
    // Signing out must work while the server is out of reach
  } finally {
    clearStoredTokens();
  }
}

export async function apiFetch<T = any>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const { accessToken } = getStoredTokens();
  const headers = new Headers(options.headers || {});
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (accessToken) {
    headers.set('Authorization', `Bearer ${accessToken}`);
  }

  let res = await request(path, { ...options, headers });

  if (res.status === 401 && path !== '/auth/login') {
    const newToken = await tryRefreshToken(accessToken);
    if (newToken) {
      headers.set('Authorization', `Bearer ${newToken}`);
      res = await request(path, { ...options, headers });
    }
  }

  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new ApiError(failureText(res.status, body), res.status);
  }

  if (res.status === 204) return undefined as T;
  return res.json();
}

export async function apiUploadFile(
  file: File,
  kind: 'video' | 'pdf' | 'submission',
  onProgress?: (pct: number) => void,
  signal?: AbortSignal,
) {
  const { accessToken } = getStoredTokens();
  return new Promise<any>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${API_URL}/media/upload?kind=${kind}`);
    if (accessToken) {
      xhr.setRequestHeader('Authorization', `Bearer ${accessToken}`);
    }
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && onProgress) {
        onProgress(Math.round((e.loaded / e.total) * 100));
      }
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(JSON.parse(xhr.responseText));
      } else {
        let body = null;
        try {
          body = JSON.parse(xhr.responseText);
        } catch {
          // Not JSON, for example an error page from a proxy
        }
        const text = failureText(
          xhr.status,
          body,
          'Chưa tải được tệp lên. Hãy thử lại.',
        );
        reject(new ApiError(text, xhr.status));
      }
    };
    xhr.onerror = () => reject(new ApiError(NETWORK_ERROR, 0));
    xhr.onabort = () => reject(new ApiError('Đã hủy tải tệp lên.', 0));
    signal?.addEventListener('abort', () => xhr.abort());
    const formData = new FormData();
    formData.append('file', file);
    xhr.send(formData);
  });
}

export async function apiDownloadFile(path: string, filename: string) {
  const { accessToken } = getStoredTokens();
  const download = (token: string | null) =>
    request(path, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
  let res = await download(accessToken);
  if (res.status === 401) {
    const newToken = await tryRefreshToken(accessToken);
    if (newToken) res = await download(newToken);
  }
  if (!res.ok)
    throw new ApiError('Máy chủ không tạo được file. Hãy thử lại.', res.status);
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
