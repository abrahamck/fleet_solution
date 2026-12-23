export interface JwtClaims {
  sub: string | null;
  email: string | null;
  role: string | null;
  exp: number | null;
}

const SUB_CLAIM_KEYS = [
  'sub',
  'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/nameidentifier',
  'nameid',
] as const;

const EMAIL_CLAIM_KEYS = [
  'email',
  'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress',
  'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/name',
  'unique_name',
] as const;

const ROLE_CLAIM_KEYS = [
  'role',
  'http://schemas.microsoft.com/ws/2008/06/identity/claims/role',
  'roles',
] as const;

function decodeBase64UrlToUtf8(segment: string): string | null {
  if (!segment || !/^[A-Za-z0-9_-]+$/.test(segment)) {
    return null;
  }

  let base64 = segment.replace(/-/g, '+').replace(/_/g, '/');
  const remainder = base64.length % 4;
  if (remainder === 1) {
    return null;
  }
  if (remainder === 2) {
    base64 += '==';
  } else if (remainder === 3) {
    base64 += '=';
  }

  try {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  } catch {
    return null;
  }
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function extractFirstStringClaim(
  payload: Record<string, unknown>,
  keys: readonly string[],
): string | null {
  for (const key of keys) {
    const value = payload[key];
    if (typeof value === 'string' && value.trim().length > 0) {
      return value.trim();
    }
    if (Array.isArray(value)) {
      const firstString = value.find(
        (item): item is string => typeof item === 'string' && item.trim().length > 0,
      );
      if (firstString) {
        return firstString.trim();
      }
    }
  }
  return null;
}

function parseNumericExp(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === 'string' && value.trim().length > 0) {
    const parsed = Number(value.trim());
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }
  return null;
}

/**
 * Decodes the UTF-8 JSON payload segment of a base64url-encoded JWT.
 * Returns null if the token is malformed or does not decode to a JSON object.
 */
export function decodeJwtPayload(token: string): Record<string, unknown> | null {
  if (typeof token !== 'string' || token.trim().length === 0) {
    return null;
  }

  const parts = token.trim().split('.');
  if (parts.length < 2 || parts.length > 3 || !parts[0] || !parts[1]) {
    return null;
  }

  const decodedJson = decodeBase64UrlToUtf8(parts[1]);
  if (!decodedJson) {
    return null;
  }

  try {
    const parsed: unknown = JSON.parse(decodedJson);
    return isPlainRecord(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * Checks whether a JWT is malformed, missing a valid `exp` claim, or expired
 * relative to the current UTC timestamp (plus optional clockSkewSeconds).
 */
export function isJwtExpired(token: string, clockSkewSeconds = 0): boolean {
  const payload = decodeJwtPayload(token);
  if (!payload) {
    return true;
  }

  const exp = parseNumericExp(payload.exp);
  if (exp === null) {
    return true;
  }

  const nowSeconds = Date.now() / 1000;
  return exp <= nowSeconds + clockSkewSeconds;
}

/**
 * Extracts standard `sub`, `email`, `role`, and `exp` claims from a JWT payload,
 * supporting both short JWT claim names and ASP.NET / XMLSoap claim URIs.
 */
export function extractJwtClaims(token: string): JwtClaims {
  const payload = decodeJwtPayload(token);
  if (!payload) {
    return {
      sub: null,
      email: null,
      role: null,
      exp: null,
    };
  }

  return {
    sub: extractFirstStringClaim(payload, SUB_CLAIM_KEYS),
    email: extractFirstStringClaim(payload, EMAIL_CLAIM_KEYS),
    role: extractFirstStringClaim(payload, ROLE_CLAIM_KEYS),
    exp: parseNumericExp(payload.exp),
  };
}
