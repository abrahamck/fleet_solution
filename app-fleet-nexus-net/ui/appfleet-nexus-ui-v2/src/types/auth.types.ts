export interface LoginRequest {
  email: string;
  password: string;
}

export interface SignupRequest {
  email: string;
  password: string;
  firstName?: string | null;
  lastName?: string | null;
}

export interface RefreshRequest {
  refreshToken: string;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  userId: string;
  email: string;
}

export interface AuthSession {
  accessToken: string;
  refreshToken?: string | null;
  email: string;
  userId: string;
}

/**
 * PascalCase localStorage shape compatible with legacy Blazor UserSession
 * for zero-friction rollback compatibility (GAP-03).
 */
export interface StoredUserSessionPascal {
  AccessToken: string;
  RefreshToken?: string | null;
  Email: string;
  UserId: string;
}
