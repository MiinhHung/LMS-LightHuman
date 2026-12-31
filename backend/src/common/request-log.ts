// Pure part of the request log. No Nest imports: the unit tests cannot load them.

/** Sent every 5 seconds by each open video, which would bury everything else. */
const VIDEO_HEARTBEAT = /^\/api\/progress\/lessons\/[^/]+\/video$/;

export interface FinishedRequest {
  method: string;
  url: string;
  /** Null when the client left before it was answered. */
  status: number | null;
  ms: number;
  userId?: string;
}

/** One line for the server log, or null for a request that is not worth one. */
export function describeRequest(
  request: FinishedRequest,
): { level: 'log' | 'warn' | 'error'; text: string } | null {
  const { method, url, status, ms, userId } = request;
  // The query stays out: it can hold file signatures and emails
  const path = url.split('?')[0];
  const refused = status !== null && status >= 400;
  if (!refused && VIDEO_HEARTBEAT.test(path)) return null;

  const user = userId ? ` user=${userId}` : '';
  return {
    level: !refused ? 'log' : status >= 500 ? 'error' : 'warn',
    text: `${method} ${path} ${status ?? 'aborted'} ${Math.round(ms)}ms${user}`,
  };
}
