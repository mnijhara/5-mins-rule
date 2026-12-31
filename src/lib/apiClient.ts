/**
 * Shared client for the AI API endpoints.
 *
 * Every AI call previously did a bare `fetch` + `response.json()` with no
 * timeout and no shape check, so:
 *  - a hung server/proxy left the spinner running forever,
 *  - a non-JSON error page (e.g. a proxy 502) surfaced a raw
 *    "Unexpected token '<'..." SyntaxError to the user, and
 *  - a malformed 200 payload was cast to the expected type and could
 *    crash rendering (e.g. `analysis.strengths.map` on undefined).
 *
 * postJson bounds the wait, parses defensively, and only ever throws
 * plain-language Errors. Callers validate the fields they render with
 * expectFields before trusting a payload.
 */

// Server-side model calls time out at 18s (primary) + up to 2x22s
// (fallback with one retry), plus upload time for large takes, so the
// client deadline must sit comfortably above that worst case.
export const AI_REQUEST_TIMEOUT_MS = 120_000;

type FetchFn = typeof fetch;

export interface PostJsonOptions {
  /** Plain-language message used when the server gives us nothing better. */
  fallbackMessage: string;
  timeoutMs?: number;
  /** Injectable for tests. */
  fetchFn?: FetchFn;
}

function friendlyStatusMessage(status: number, fallback: string): string {
  if (status === 413) return 'That recording is too large to analyse. Try a shorter take.';
  if (status === 415) return 'That file format is not supported. Try recording in the app instead.';
  if (status === 429) return 'Too many requests right now. Wait a minute and try again.';
  if (status >= 500) return `${fallback} The server had a problem — please try again in a moment.`;
  return `${fallback} (error ${status})`;
}

export async function postJson<T>(
  url: string,
  init: { headers?: Record<string, string>; body: BodyInit },
  options: PostJsonOptions
): Promise<T> {
  const fetchFn = options.fetchFn ?? fetch;
  const timeoutMs = options.timeoutMs ?? AI_REQUEST_TIMEOUT_MS;
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  let response: Response;
  try {
    response = await fetchFn(url, {
      method: 'POST',
      headers: init.headers,
      body: init.body,
      signal: controller.signal,
    });
  } catch (err) {
    if (timedOut) {
      throw new Error(
        `${options.fallbackMessage} It took too long to respond — check your connection and try again. Your recording is still saved on this device.`
      );
    }
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error(`${options.fallbackMessage} The request was interrupted — please try again.`);
    }
    throw new Error(
      `${options.fallbackMessage} Could not reach the server — check your connection and try again.`
    );
  } finally {
    clearTimeout(timer);
  }

  const text = await response.text().catch(() => '');
  let payload: unknown = null;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = null; // e.g. an HTML error page from a proxy
    }
  }

  if (!response.ok) {
    const serverError =
      payload && typeof payload === 'object' && 'error' in payload
        ? (payload as { error?: unknown }).error
        : undefined;
    if (typeof serverError === 'string' && serverError.trim()) {
      throw new Error(serverError.slice(0, 300));
    }
    throw new Error(friendlyStatusMessage(response.status, options.fallbackMessage));
  }

  if (!payload || typeof payload !== 'object') {
    throw new Error(
      `${options.fallbackMessage} The server returned an unreadable response — please try again.`
    );
  }
  return payload as T;
}

/**
 * Verify the fields a caller is about to render/persist actually have the
 * expected shape, so a malformed 200 becomes a retryable error message
 * instead of a render crash. Returns the payload typed as T.
 */
export function expectFields<T>(
  payload: unknown,
  shape: { strings?: string[]; arrays?: string[]; numbers?: string[] },
  fallbackMessage: string
): T {
  const record = (payload ?? {}) as Record<string, unknown>;
  const bad =
    (shape.strings ?? []).some((k) => typeof record[k] !== 'string') ||
    (shape.arrays ?? []).some((k) => !Array.isArray(record[k])) ||
    (shape.numbers ?? []).some(
      (k) => typeof record[k] !== 'number' || !Number.isFinite(record[k] as number)
    );
  if (bad) {
    throw new Error(
      `${fallbackMessage} The result came back incomplete — please try again.`
    );
  }
  return payload as T;
}
