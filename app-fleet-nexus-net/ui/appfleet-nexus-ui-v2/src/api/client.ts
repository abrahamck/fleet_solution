import { ApiError } from '@/types/api.types';

export { ApiError };

export type TokenProvider = () => string | null;
export type UnauthorizedHandler = () => void;

export interface ApiRequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  headers?: HeadersInit;
  skipAuth?: boolean;
  signal?: AbortSignal;
}

let tokenProvider: TokenProvider | null = null;
let unauthorizedHandler: UnauthorizedHandler | null = null;

/**
 * Registers a callback that returns the active Bearer JWT access token.
 * AuthContext registers this during initialization to avoid circular imports.
 */
export function setTokenProvider(provider: TokenProvider | null): void {
  tokenProvider = provider;
}

/**
 * Registers a global handler invoked whenever an authenticated API call returns 401.
 */
export function setUnauthorizedHandler(
  handler: UnauthorizedHandler | null,
): void {
  unauthorizedHandler = handler;
}

/**
 * Returns the configured API base URL with any trailing slashes stripped.
 */
export function getApiBaseUrl(): string {
  const raw = import.meta.env.VITE_API_BASE_URL ?? '';
  return raw.trim().replace(/\/+$/, '');
}

function buildRequestUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) {
    return path;
  }

  const baseUrl = getApiBaseUrl();
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${baseUrl}${normalizedPath}`;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function getFallbackStatusMessage(status: number): string {
  switch (status) {
    case 400:
      return 'The request was invalid. Please review your inputs.';
    case 401:
      return 'Your session has expired. Please sign in again.';
    case 403:
      return 'You do not have permission to perform this action.';
    case 404:
      return 'The requested resource was not found.';
    case 409:
      return 'The request could not be completed due to a conflict.';
    default:
      return status >= 500
        ? 'An internal server error occurred. Please try again later.'
        : `Request failed with status ${status}.`;
  }
}

/**
 * Parses non-2xx backend responses into a unified typed ApiError across all 4
 * FleetNexus API error shapes (GAP-05):
 *   1. ASP.NET Core ValidationProblemDetails: { errors: Record<string, string[] | string>, title? }
 *   2. Standard domain error:                 { message: string } (400, 404, 409 I-005, 500)
 *   3. Alpha waitlist error:                  { error: string }
 *   4. Envelope / plain-text / fallback:      { success: false, message } or non-JSON body
 */
export function normalizeApiErrorPayload(
  status: number,
  rawBody: string,
): ApiError {
  const trimmedBody = rawBody.trim();

  if (trimmedBody.length > 0) {
    try {
      const parsed: unknown = JSON.parse(trimmedBody);

      if (isPlainRecord(parsed)) {
        // Shape 1: ASP.NET Core ValidationProblemDetails ({ errors: { Field: [...] } })
        if (isPlainRecord(parsed.errors)) {
          const fieldErrors: Record<string, string[]> = {};
          const joinedMessages: string[] = [];

          for (const [field, value] of Object.entries(parsed.errors)) {
            if (Array.isArray(value)) {
              const messages = value
                .filter((item): item is string => typeof item === 'string')
                .map((item) => item.trim())
                .filter((item) => item.length > 0);

              if (messages.length > 0) {
                fieldErrors[field] = messages;
                joinedMessages.push(...messages);
              }
            } else if (typeof value === 'string' && value.trim().length > 0) {
              const trimmedMsg = value.trim();
              fieldErrors[field] = [trimmedMsg];
              joinedMessages.push(trimmedMsg);
            }
          }

          const message =
            joinedMessages.length > 0
              ? joinedMessages.join(' ')
              : typeof parsed.title === 'string' && parsed.title.trim().length > 0
                ? parsed.title.trim()
                : 'Validation failed. Please review your inputs.';

          return new ApiError(
            status,
            message,
            Object.keys(fieldErrors).length > 0 ? fieldErrors : undefined,
          );
        }

        // Shape 2 & Shape 4: Standard domain error ({ message }) or envelope ({ success: false, message })
        if (
          typeof parsed.message === 'string' &&
          parsed.message.trim().length > 0
        ) {
          return new ApiError(status, parsed.message.trim());
        }

        // Shape 3: Alpha waitlist error ({ error })
        if (
          typeof parsed.error === 'string' &&
          parsed.error.trim().length > 0
        ) {
          return new ApiError(status, parsed.error.trim());
        }

        // ProblemDetails without `errors` ({ detail } or { title })
        if (
          typeof parsed.detail === 'string' &&
          parsed.detail.trim().length > 0
        ) {
          return new ApiError(status, parsed.detail.trim());
        }

        if (
          typeof parsed.title === 'string' &&
          parsed.title.trim().length > 0
        ) {
          return new ApiError(status, parsed.title.trim());
        }
      }
    } catch {
      // Non-JSON response: expose concise plain-text bodies (avoid dumping HTML documents)
      const looksLikeHtml = /^<!doctype html|^<html/i.test(trimmedBody);
      if (!looksLikeHtml) {
        return new ApiError(status, trimmedBody);
      }
    }
  }

  return new ApiError(status, getFallbackStatusMessage(status));
}

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  const { method = 'GET', body, headers: customHeaders, skipAuth = false, signal } = options;

  const headers = new Headers(customHeaders);
  if (!headers.has('Accept')) {
    headers.set('Accept', 'application/json');
  }

  if (!skipAuth) {
    const token = tokenProvider?.();
    if (token && token.trim().length > 0 && !headers.has('Authorization')) {
      headers.set('Authorization', `Bearer ${token.trim()}`);
    }
  }

  let serializedBody: BodyInit | undefined;
  if (body !== undefined) {
    if (
      typeof body === 'string' ||
      body instanceof FormData ||
      body instanceof Blob ||
      body instanceof URLSearchParams
    ) {
      serializedBody = body;
    } else {
      if (!headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
      }
      serializedBody = JSON.stringify(body);
    }
  }

  const response = await fetch(buildRequestUrl(path), {
    method,
    headers,
    body: serializedBody,
    signal,
  });

  if (response.status === 401 && !skipAuth) {
    unauthorizedHandler?.();
  }

  if (!response.ok) {
    const rawErrorText = await response.text();
    throw normalizeApiErrorPayload(response.status, rawErrorText);
  }

  if (response.status === 204 || response.status === 205) {
    return undefined as T;
  }

  const rawText = await response.text();
  if (rawText.trim().length === 0) {
    return undefined as T;
  }

  return JSON.parse(rawText) as T;
}
