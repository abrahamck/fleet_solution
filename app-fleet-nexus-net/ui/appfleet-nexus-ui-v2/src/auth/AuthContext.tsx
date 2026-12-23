import { useQueryClient } from '@tanstack/react-query';
import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import * as authApi from '@/api/auth.api';
import { setTokenProvider, setUnauthorizedHandler } from '@/api/client';
import type {
  AuthResponse,
  AuthSession,
  LoginRequest,
  SignupRequest,
} from '@/types/auth.types';
import { extractJwtClaims, isJwtExpired } from './jwt';
import {
  clearStoredSession,
  readStoredSession,
  writeStoredSession,
} from './sessionStorage';

export interface AuthContextValue {
  session: AuthSession | null;
  isAuthenticated: boolean;
  userEmail: string | null;
  userId: string | null;
  userRole: string | null;
  setSession: (session: AuthSession) => void;
  login: (request: LoginRequest) => Promise<AuthSession>;
  signup: (request: SignupRequest) => Promise<AuthSession>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function mapAuthResponseToSession(response: AuthResponse): AuthSession {
  return {
    accessToken: response.accessToken,
    refreshToken: response.refreshToken,
    email: response.email,
    userId: response.userId,
  };
}

export interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const queryClient = useQueryClient();
  const [session, setSessionState] = useState<AuthSession | null>(() =>
    readStoredSession(),
  );

  const sessionRef = useRef<AuthSession | null>(session);
  sessionRef.current = session;

  const setSession = useCallback((nextSession: AuthSession) => {
    writeStoredSession(nextSession);
    sessionRef.current = nextSession;
    setSessionState(nextSession);
  }, []);

  const logout = useCallback(() => {
    clearStoredSession();
    sessionRef.current = null;
    setSessionState(null);
    queryClient.clear();
  }, [queryClient]);

  const logoutRef = useRef(logout);
  logoutRef.current = logout;

  // Register synchronously during initial render so even first-render queries
  // have immediate access to the hydrated Bearer token and 401 handler.
  const isRegisteredRef = useRef(false);
  if (!isRegisteredRef.current) {
    setTokenProvider(() => sessionRef.current?.accessToken ?? null);
    setUnauthorizedHandler(() => {
      logoutRef.current();
    });
    isRegisteredRef.current = true;
  }

  // Re-register in useLayoutEffect so React StrictMode remounts restore the
  // handlers before any child useEffect / TanStack Query fetch executes.
  useLayoutEffect(() => {
    setTokenProvider(() => sessionRef.current?.accessToken ?? null);
    setUnauthorizedHandler(() => {
      logoutRef.current();
    });

    return () => {
      isRegisteredRef.current = false;
      setTokenProvider(null);
      setUnauthorizedHandler(null);
    };
  }, []);

  const login = useCallback(
    async (request: LoginRequest): Promise<AuthSession> => {
      const response = await authApi.login(request);
      const nextSession = mapAuthResponseToSession(response);
      setSession(nextSession);
      return nextSession;
    },
    [setSession],
  );

  const signup = useCallback(
    async (request: SignupRequest): Promise<AuthSession> => {
      const response = await authApi.signup(request);
      const nextSession = mapAuthResponseToSession(response);
      if (nextSession.accessToken.trim().length > 0) {
        setSession(nextSession);
      }
      return nextSession;
    },
    [setSession],
  );

  const value = useMemo<AuthContextValue>(() => {
    const claims = session ? extractJwtClaims(session.accessToken) : null;
    const isAuthenticated = Boolean(
      session &&
        session.accessToken.trim().length > 0 &&
        !isJwtExpired(session.accessToken),
    );

    return {
      session,
      isAuthenticated,
      userEmail: isAuthenticated
        ? session?.email || claims?.email || null
        : null,
      userId: isAuthenticated ? session?.userId || claims?.sub || null : null,
      userRole: isAuthenticated ? (claims?.role ?? null) : null,
      setSession,
      login,
      signup,
      logout,
    };
  }, [session, setSession, login, signup, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
