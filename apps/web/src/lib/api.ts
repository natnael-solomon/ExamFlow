/**
 * Thin fetch wrapper around the gateway API.
 *
 * - Access tokens are short-lived JWTs issued by auth-service (`GET /api/auth/token`).
 * - The Better Auth session cookie is sent with every request (`credentials: include`).
 * - On a 401 the client fetches a fresh JWT once and retries the request.
 */
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

let accessToken: string | null = null;
let tokenRequest: Promise<string | null> | null = null;

export function setAccessToken(value: string | null): void {
  accessToken = value;
}

export function getAccessToken(): string | null {
  return accessToken;
}

/** Obtains a fresh JWT from auth-service using the current session cookie. */
export async function fetchAccessToken(): Promise<string | null> {
  if (tokenRequest) {
    return tokenRequest;
  }
  tokenRequest = (async () => {
    try {
      const response = await fetch('/api/auth/token', {
        credentials: 'include',
        headers: { accept: 'application/json' },
      });
      if (!response.ok) {
        return null;
      }
      const data = (await response.json()) as { token?: unknown };
      accessToken = typeof data.token === 'string' ? data.token : null;
      return accessToken;
    } catch {
      return null;
    }
  })();
  try {
    return await tokenRequest;
  } finally {
    tokenRequest = null;
  }
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  signal?: AbortSignal;
  /** Skip the bearer token (only used for unauthenticated demo calls). */
  skipAuth?: boolean;
}

async function send(path: string, options: RequestOptions, token: string | null): Promise<Response> {
  const headers: Record<string, string> = { accept: 'application/json' };
  if (token) {
    headers.authorization = `Bearer ${token}`;
  }
  let body: BodyInit | undefined;
  if (options.body !== undefined) {
    headers['content-type'] = 'application/json';
    body = JSON.stringify(options.body);
  }
  return fetch(path, {
    method: options.method ?? 'GET',
    headers,
    body,
    signal: options.signal,
    credentials: 'include',
  });
}

async function toApiError(response: Response): Promise<ApiError> {
  let message = response.statusText || 'Request failed';
  try {
    const data = (await response.json()) as { message?: string | string[] };
    if (data && data.message) {
      message = Array.isArray(data.message) ? data.message.join('; ') : data.message;
    }
  } catch {
    // Response body was empty or not JSON; keep the status text.
  }
  return new ApiError(response.status, message);
}

export async function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  let response = await send(path, options, options.skipAuth ? null : accessToken);
  if (response.status === 401 && !options.skipAuth) {
    const fresh = await fetchAccessToken();
    if (fresh) {
      response = await send(path, options, fresh);
    }
    if (response.status === 401) {
      window.dispatchEvent(new Event('exam:unauthorized'));
    }
  }
  if (!response.ok) {
    throw await toApiError(response);
  }
  if (response.status === 204) {
    return undefined as T;
  }
  const text = await response.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

/** Authenticated binary download (report export). */
export async function apiDownload(path: string): Promise<{ blob: Blob; filename: string | null }> {
  const request = (token: string | null) =>
    fetch(path, {
      headers: token ? { authorization: `Bearer ${token}` } : undefined,
      credentials: 'include',
    });

  let response = await request(accessToken);
  if (response.status === 401) {
    const fresh = await fetchAccessToken();
    if (fresh) {
      response = await request(fresh);
    }
  }
  if (!response.ok) {
    throw await toApiError(response);
  }
  const disposition = response.headers.get('content-disposition');
  const match = disposition?.match(/filename="?([^";]+)"?/i);
  return { blob: await response.blob(), filename: match ? match[1] : null };
}

export function errorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (error instanceof ApiError) {
    return error.message;
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
}
