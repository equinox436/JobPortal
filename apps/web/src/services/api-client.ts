/**
 * Minimal typed fetch client for the Express REST API.
 * Always sends cookies (JWT auth) and unwraps the standard API envelope.
 */

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly errors?: Array<{ field?: string; message: string }>,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers ?? {}),
    },
  });

  const body: unknown = await res.json().catch(() => null);

  if (!res.ok) {
    const err = body as { message?: string; errors?: Array<{ field?: string; message: string }> } | null;
    throw new ApiError(err?.message ?? `Request failed with status ${res.status}`, res.status, err?.errors);
  }

  // Unwrap the { success, data } envelope used by the API.
  if (body && typeof body === 'object' && 'success' in body) {
    const envelope = body as { success: boolean; data: T };
    if (envelope.success) return envelope.data;
  }

  return body as T;
}

/**
 * Absolute URL for an API path on the API origin — needed for browser
 * navigations (resume downloads) where fetch's relative resolution would
 * hit the Next.js server instead of Express.
 */
export function apiUrl(path: string): string {
  const origin = API_BASE.replace(/\/api\/v1\/?$/, '');
  return `${origin}${path.startsWith('/') ? path : `/${path}`}`;
}
