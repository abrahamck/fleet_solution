import { useQuery } from '@tanstack/react-query';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { createElement } from 'react';
import { Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { apiRequest } from '@/api/client';
import { useAuth } from '@/auth/AuthContext';
import { decodeJwtPayload, extractJwtClaims, isJwtExpired } from '@/auth/jwt';
import { ProtectedRoute } from '@/auth/ProtectedRoute';
import {
  AUTH_SESSION_STORAGE_KEY,
  clearStoredSession,
  readStoredSession,
  writeStoredSession,
} from '@/auth/sessionStorage';
import {
  createMockJwt,
  MOCK_ACCESS_TOKEN,
  MOCK_USER_ID,
} from '@/test/mocks/handlers';
import { server } from '@/test/mocks/server';
import { createTestQueryClient, renderWithProviders } from '@/test/testUtils';

function encodeUtf8Base64Url(value: string): string {
  const bytes = new TextEncoder().encode(value);
  let binary = '';
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function createUtf8Jwt(payload: Record<string, unknown>): string {
  const header = encodeUtf8Base64Url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = encodeUtf8Base64Url(JSON.stringify(payload));
  return `${header}.${body}.sig`;
}

describe('jwt utilities', () => {
  it('decodes UTF-8 base64url JWT payloads and rejects malformed tokens', () => {
    const token = createUtf8Jwt({
      sub: MOCK_USER_ID,
      email: 'jose@demo.com',
      name: 'José García',
      exp: 4102444800,
    });

    const payload = decodeJwtPayload(token);
    expect(payload).not.toBeNull();
    expect(payload?.name).toBe('José García');
    expect(payload?.email).toBe('jose@demo.com');

    expect(decodeJwtPayload('')).toBeNull();
    expect(decodeJwtPayload('not-a-jwt')).toBeNull();
    expect(decodeJwtPayload('header.!!!invalid!!!.sig')).toBeNull();
  });

  it('detects valid, expired, clock-skewed, and malformed JWT exp claims', () => {
    const nowSeconds = Math.floor(Date.now() / 1000);
    const validToken = createMockJwt({ exp: nowSeconds + 300 });
    const expiredToken = createMockJwt({ exp: nowSeconds - 10 });
    const soonExpiringToken = createMockJwt({ exp: nowSeconds + 20 });
    const missingExpToken = createMockJwt({ sub: MOCK_USER_ID });

    expect(isJwtExpired(validToken)).toBe(false);
    expect(isJwtExpired(expiredToken)).toBe(true);
    expect(isJwtExpired(soonExpiringToken, 0)).toBe(false);
    expect(isJwtExpired(soonExpiringToken, 30)).toBe(true);
    expect(isJwtExpired(missingExpToken)).toBe(true);
    expect(isJwtExpired('malformed')).toBe(true);
  });

  it('extracts short and ASP.NET XMLSoap claim URIs', () => {
    const shortClaims = extractJwtClaims(MOCK_ACCESS_TOKEN);
    expect(shortClaims.sub).toBe(MOCK_USER_ID);
    expect(shortClaims.email).toBe('testuser@demo.com');
    expect(shortClaims.role).toBe('Admin');

    const aspNetToken = createMockJwt({
      'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/nameidentifier':
        'user-uri-123',
      'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress':
        'dispatcher@fleetnexus.io',
      'http://schemas.microsoft.com/ws/2008/06/identity/claims/role': [
        'FleetManager',
      ],
      exp: 4102444800,
    });

    const uriClaims = extractJwtClaims(aspNetToken);
    expect(uriClaims.sub).toBe('user-uri-123');
    expect(uriClaims.email).toBe('dispatcher@fleetnexus.io');
    expect(uriClaims.role).toBe('FleetManager');
  });
});

describe('sessionStorage bidirectional adapter (GAP-03)', () => {
  it('hydrates legacy Blazor PascalCase auth_session from localStorage', () => {
    window.localStorage.setItem(
      AUTH_SESSION_STORAGE_KEY,
      JSON.stringify({
        AccessToken: MOCK_ACCESS_TOKEN,
        RefreshToken: 'blazor-refresh',
        Email: 'blazor@demo.com',
        UserId: MOCK_USER_ID,
      }),
    );

    const session = readStoredSession();
    expect(session).toEqual({
      accessToken: MOCK_ACCESS_TOKEN,
      refreshToken: 'blazor-refresh',
      email: 'blazor@demo.com',
      userId: MOCK_USER_ID,
    });
  });

  it('hydrates camelCase auth_session from localStorage', () => {
    window.localStorage.setItem(
      AUTH_SESSION_STORAGE_KEY,
      JSON.stringify({
        accessToken: MOCK_ACCESS_TOKEN,
        refreshToken: 'camel-refresh',
        email: 'camel@demo.com',
        userId: MOCK_USER_ID,
      }),
    );

    const session = readStoredSession();
    expect(session).toEqual({
      accessToken: MOCK_ACCESS_TOKEN,
      refreshToken: 'camel-refresh',
      email: 'camel@demo.com',
      userId: MOCK_USER_ID,
    });
  });

  it('always writes strict PascalCase JSON for Blazor rollback compatibility', () => {
    writeStoredSession({
      accessToken: MOCK_ACCESS_TOKEN,
      refreshToken: 'refresh-123',
      email: 'testuser@demo.com',
      userId: MOCK_USER_ID,
    });

    const raw = window.localStorage.getItem(AUTH_SESSION_STORAGE_KEY);
    expect(raw).not.toBeNull();
    const parsed = JSON.parse(raw as string) as Record<string, unknown>;
    expect(parsed).toEqual({
      AccessToken: MOCK_ACCESS_TOKEN,
      RefreshToken: 'refresh-123',
      Email: 'testuser@demo.com',
      UserId: MOCK_USER_ID,
    });
    expect('accessToken' in parsed).toBe(false);

    clearStoredSession();
    expect(window.localStorage.getItem(AUTH_SESSION_STORAGE_KEY)).toBeNull();
  });

  it('auto-clears expired or malformed sessions on boot', () => {
    const expiredToken = createMockJwt({
      sub: MOCK_USER_ID,
      email: 'expired@demo.com',
      exp: Math.floor(Date.now() / 1000) - 60,
    });

    window.localStorage.setItem(
      AUTH_SESSION_STORAGE_KEY,
      JSON.stringify({
        AccessToken: expiredToken,
        RefreshToken: 'old-refresh',
        Email: 'expired@demo.com',
        UserId: MOCK_USER_ID,
      }),
    );

    expect(readStoredSession()).toBeNull();
    expect(window.localStorage.getItem(AUTH_SESSION_STORAGE_KEY)).toBeNull();

    window.localStorage.setItem(AUTH_SESSION_STORAGE_KEY, '{invalid-json');
    expect(readStoredSession()).toBeNull();
    expect(window.localStorage.getItem(AUTH_SESSION_STORAGE_KEY)).toBeNull();
  });
});

function AuthHarness() {
  const { isAuthenticated, userEmail, userId, userRole, login, logout } =
    useAuth();

  return createElement(
    'div',
    null,
    createElement(
      'div',
      { 'data-testid': 'auth-status' },
      isAuthenticated ? 'authenticated' : 'anonymous',
    ),
    createElement('div', { 'data-testid': 'auth-email' }, userEmail ?? 'none'),
    createElement('div', { 'data-testid': 'auth-user-id' }, userId ?? 'none'),
    createElement('div', { 'data-testid': 'auth-role' }, userRole ?? 'none'),
    createElement(
      'button',
      {
        type: 'button',
        onClick: () => {
          void login({ email: 'testuser@demo.com', password: 'Password1!' });
        },
      },
      'Login',
    ),
    createElement('button', { type: 'button', onClick: logout }, 'Logout'),
    createElement(
      'button',
      {
        type: 'button',
        onClick: () => {
          void apiRequest('/api/dashboard/kpis').catch(() => undefined);
        },
      },
      'Call Protected API',
    ),
  );
}

function FirstRenderQueryHarness() {
  const { data } = useQuery({
    queryKey: ['first-render-auth-check'],
    queryFn: () => apiRequest<{ ok: boolean }>('/api/first-render-check'),
  });

  return createElement(
    'div',
    { 'data-testid': 'query-result' },
    data?.ok ? 'ok' : 'loading',
  );
}

describe('AuthContext & ProtectedRoute', () => {
  it('writes PascalCase session on login and clears localStorage and TanStack Query cache on logout', async () => {
    const user = userEvent.setup();
    const queryClient = createTestQueryClient();

    renderWithProviders(createElement(AuthHarness), { queryClient });

    expect(screen.getByTestId('auth-status')).toHaveTextContent('anonymous');

    await user.click(screen.getByRole('button', { name: 'Login' }));

    await waitFor(() => {
      expect(screen.getByTestId('auth-status')).toHaveTextContent(
        'authenticated',
      );
    });
    expect(screen.getByTestId('auth-email')).toHaveTextContent(
      'testuser@demo.com',
    );
    expect(screen.getByTestId('auth-user-id')).toHaveTextContent(MOCK_USER_ID);
    expect(screen.getByTestId('auth-role')).toHaveTextContent('Admin');

    const storedRaw = window.localStorage.getItem(AUTH_SESSION_STORAGE_KEY);
    expect(storedRaw).not.toBeNull();
    const stored = JSON.parse(storedRaw as string) as Record<string, unknown>;
    expect(stored.AccessToken).toBe(MOCK_ACCESS_TOKEN);
    expect(stored.Email).toBe('testuser@demo.com');
    expect(stored.UserId).toBe(MOCK_USER_ID);

    // Seed tenant cache with infinite gcTime so only queryClient.clear() can evict it
    queryClient.setQueryDefaults(['tenant-secret'], { gcTime: Infinity });
    queryClient.setQueryData(['tenant-secret'], { fleetCount: 42 });
    expect(queryClient.getQueryData(['tenant-secret'])).toEqual({
      fleetCount: 42,
    });

    await user.click(screen.getByRole('button', { name: 'Logout' }));

    expect(screen.getByTestId('auth-status')).toHaveTextContent('anonymous');
    expect(window.localStorage.getItem(AUTH_SESSION_STORAGE_KEY)).toBeNull();
    expect(queryClient.getQueryData(['tenant-secret'])).toBeUndefined();
  });

  it('attaches Bearer token immediately on first-render queries from hydrated session', async () => {
    let observedAuthHeader: string | null = null;
    server.use(
      http.get('*/api/first-render-check', ({ request }) => {
        observedAuthHeader = request.headers.get('Authorization');
        return HttpResponse.json({ ok: true });
      }),
    );

    window.localStorage.setItem(
      AUTH_SESSION_STORAGE_KEY,
      JSON.stringify({
        AccessToken: MOCK_ACCESS_TOKEN,
        RefreshToken: 'refresh-tok',
        Email: 'testuser@demo.com',
        UserId: MOCK_USER_ID,
      }),
    );

    renderWithProviders(createElement(FirstRenderQueryHarness));

    await waitFor(() => {
      expect(screen.getByTestId('query-result')).toHaveTextContent('ok');
    });
    expect(observedAuthHeader).toBe(`Bearer ${MOCK_ACCESS_TOKEN}`);
  });

  it('triggers clean logout when an authenticated API call returns 401', async () => {
    const user = userEvent.setup();
    server.use(
      http.get('*/api/dashboard/kpis', () =>
        HttpResponse.json({ message: 'Token expired' }, { status: 401 }),
      ),
    );

    renderWithProviders(createElement(AuthHarness), {
      initialSession: {
        accessToken: MOCK_ACCESS_TOKEN,
        refreshToken: 'refresh-tok',
        email: 'testuser@demo.com',
        userId: MOCK_USER_ID,
      },
    });

    expect(screen.getByTestId('auth-status')).toHaveTextContent('authenticated');

    await user.click(screen.getByRole('button', { name: 'Call Protected API' }));

    await waitFor(() => {
      expect(screen.getByTestId('auth-status')).toHaveTextContent('anonymous');
    });
    expect(window.localStorage.getItem(AUTH_SESSION_STORAGE_KEY)).toBeNull();
  });

  it('ProtectedRoute renders AccessDenied when unauthenticated and children when authenticated', () => {
    const guardedRoutes = createElement(
      Routes,
      null,
      createElement(Route, {
        path: '/inventory',
        element: createElement(
          ProtectedRoute,
          null,
          createElement('h1', null, 'Inventory Workspace'),
        ),
      }),
    );

    const { unmount } = renderWithProviders(guardedRoutes, {
      initialEntries: ['/inventory'],
    });

    expect(
      screen.getByRole('heading', { name: 'Access Denied' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('You need to sign in to access this resource.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Sign In' })).toHaveAttribute(
      'href',
      '/login',
    );
    expect(screen.getByRole('link', { name: 'Create Account' })).toHaveAttribute(
      'href',
      '/signup',
    );
    expect(screen.getByRole('link', { name: 'Return Home' })).toHaveAttribute(
      'href',
      '/',
    );

    unmount();

    renderWithProviders(guardedRoutes, {
      initialEntries: ['/inventory'],
      initialSession: {
        accessToken: MOCK_ACCESS_TOKEN,
        refreshToken: 'refresh-tok',
        email: 'testuser@demo.com',
        userId: MOCK_USER_ID,
      },
    });

    expect(
      screen.getByRole('heading', { name: 'Inventory Workspace' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'Access Denied' }),
    ).not.toBeInTheDocument();
  });

  it('ProtectedRoute renders Outlet when no children are passed and user is authenticated', () => {
    const outletRoutes = createElement(
      Routes,
      null,
      createElement(
        Route,
        { element: createElement(ProtectedRoute) },
        createElement(Route, {
          path: '/inventory',
          element: createElement('h1', null, 'Outlet Inventory'),
        }),
      ),
    );

    renderWithProviders(outletRoutes, {
      initialEntries: ['/inventory'],
      initialSession: {
        accessToken: MOCK_ACCESS_TOKEN,
        refreshToken: 'refresh-tok',
        email: 'testuser@demo.com',
        userId: MOCK_USER_ID,
      },
    });

    expect(
      screen.getByRole('heading', { name: 'Outlet Inventory' }),
    ).toBeInTheDocument();
  });
});
