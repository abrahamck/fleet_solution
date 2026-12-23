import type { AuthSession, StoredUserSessionPascal } from '@/types/auth.types';
import { extractJwtClaims, isJwtExpired } from './jwt';

export const AUTH_SESSION_STORAGE_KEY = 'auth_session';

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readNonEmptyString(value: unknown): string | null {
  if (typeof value !== 'string') {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Removes the persisted authentication session from localStorage.
 */
export function clearStoredSession(): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    window.localStorage.removeItem(AUTH_SESSION_STORAGE_KEY);
  } catch {
    // Ignore storage access errors in restricted browser environments.
  }
}

/**
 * Reads and validates `localStorage["auth_session"]`.
 * Accepts both Blazor PascalCase (`AccessToken`, `RefreshToken`, `Email`, `UserId`)
 * and camelCase (`accessToken`, `refreshToken`, `email`, `userId`) shapes (GAP-03).
 * Automatically removes malformed or expired sessions and returns null.
 */
export function readStoredSession(): AuthSession | null {
  if (typeof window === 'undefined') {
    return null;
  }

  let rawJson: string | null = null;
  try {
    rawJson = window.localStorage.getItem(AUTH_SESSION_STORAGE_KEY);
  } catch {
    return null;
  }

  if (!rawJson || rawJson.trim().length === 0) {
    return null;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    clearStoredSession();
    return null;
  }

  if (!isPlainRecord(parsed)) {
    clearStoredSession();
    return null;
  }

  const accessToken =
    readNonEmptyString(parsed.AccessToken) ?? readNonEmptyString(parsed.accessToken);

  if (!accessToken || isJwtExpired(accessToken)) {
    clearStoredSession();
    return null;
  }

  const claims = extractJwtClaims(accessToken);
  const refreshToken =
    readNonEmptyString(parsed.RefreshToken) ??
    readNonEmptyString(parsed.refreshToken) ??
    null;
  const email =
    readNonEmptyString(parsed.Email) ??
    readNonEmptyString(parsed.email) ??
    claims.email ??
    '';
  const userId =
    readNonEmptyString(parsed.UserId) ??
    readNonEmptyString(parsed.userId) ??
    claims.sub ??
    '';

  return {
    accessToken,
    refreshToken,
    email,
    userId,
  };
}

/**
 * Writes the active session into `localStorage["auth_session"]` using strict
 * PascalCase keys so legacy Blazor WASM containers can deserialize it on
 * instant rollback (GAP-03).
 */
export function writeStoredSession(session: AuthSession): void {
  if (typeof window === 'undefined') {
    return;
  }

  const pascalPayload: StoredUserSessionPascal = {
    AccessToken: session.accessToken,
    RefreshToken: session.refreshToken ?? null,
    Email: session.email,
    UserId: session.userId,
  };

  try {
    window.localStorage.setItem(
      AUTH_SESSION_STORAGE_KEY,
      JSON.stringify(pascalPayload),
    );
  } catch {
    // Ignore quota or private-browsing storage errors.
  }
}
