import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { AppRoutes } from '@/App';
import { MOCK_ACCESS_TOKEN, MOCK_USER_ID } from '@/test/mocks/handlers';
import { server } from '@/test/mocks/server';
import { renderWithProviders } from '@/test/testUtils';
import type { AuthSession } from '@/types/auth.types';

const AUTHENTICATED_SESSION: AuthSession = {
  accessToken: MOCK_ACCESS_TOKEN,
  refreshToken: 'mock-refresh-token',
  email: 'testuser@demo.com',
  userId: MOCK_USER_ID,
};

describe('AuthFlows, MainLayout, NavMenu & ProtectedRoute (TASK-006)', () => {
  describe('LoginPage', () => {
    it('logs in successfully, persists PascalCase session in localStorage, and navigates to /', async () => {
      const user = userEvent.setup();
      renderWithProviders(<AppRoutes />, { initialEntries: ['/login'] });

      const emailInput = screen.getByLabelText(/email address/i);
      const passwordInput = screen.getByLabelText(/password/i);

      expect(emailInput).toHaveAttribute('autocomplete', 'username email');
      expect(passwordInput).toHaveAttribute('autocomplete', 'current-password');

      await user.type(emailInput, 'testuser@demo.com');
      await user.type(passwordInput, 'DemoPass123!');
      await user.click(screen.getByRole('button', { name: /sign in/i }));

      await waitFor(() => {
        expect(
          screen.getByRole('heading', { name: /fleet dashboard/i }),
        ).toBeInTheDocument();
      });

      const rawSession = window.localStorage.getItem('auth_session');
      expect(rawSession).not.toBeNull();
      const parsed = JSON.parse(rawSession ?? '{}') as Record<string, unknown>;
      expect(parsed).toMatchObject({
        AccessToken: MOCK_ACCESS_TOKEN,
        RefreshToken: 'mock-refresh-token',
        Email: 'testuser@demo.com',
        UserId: MOCK_USER_ID,
      });
    });

    it('renders server error banner with role="alert" on failed login', async () => {
      server.use(
        http.post('*/api/auth/login', () =>
          HttpResponse.json(
            { message: 'Invalid email or password.' },
            { status: 401 },
          ),
        ),
      );

      const user = userEvent.setup();
      renderWithProviders(<AppRoutes />, { initialEntries: ['/login'] });

      await user.type(
        screen.getByLabelText(/email address/i),
        'wrong@demo.com',
      );
      await user.type(screen.getByLabelText(/password/i), 'badpass');
      await user.click(screen.getByRole('button', { name: /sign in/i }));

      const alert = await screen.findByRole('alert');
      expect(alert).toHaveTextContent('Invalid email or password.');
      expect(window.localStorage.getItem('auth_session')).toBeNull();
    });

    it('shows client-side validation messages when fields are invalid', async () => {
      const user = userEvent.setup();
      renderWithProviders(<AppRoutes />, { initialEntries: ['/login'] });

      await user.click(screen.getByRole('button', { name: /sign in/i }));

      expect(
        await screen.findByText(/email address is required/i),
      ).toBeInTheDocument();
      expect(screen.getByText(/password is required/i)).toBeInTheDocument();
    });
  });

  describe('SignupPage (5-step wizard — ADR-018 & GAP-03)', () => {
    it('validates each step, advances via Enter, never persists passwords, clears signup_state, and navigates to /', async () => {
      let capturedBody: Record<string, unknown> | null = null;
      server.use(
        http.post('*/api/auth/signup', async ({ request }) => {
          capturedBody = (await request.json()) as Record<string, unknown>;
          return HttpResponse.json({
            accessToken: MOCK_ACCESS_TOKEN,
            refreshToken: 'mock-refresh-token',
            userId: MOCK_USER_ID,
            email: 'jane.doe@fleet.io',
          });
        }),
      );

      const user = userEvent.setup();
      const { container } = renderWithProviders(<AppRoutes />, {
        initialEntries: ['/signup'],
      });

      const getProgressEl = () =>
        container.querySelector('.wizard-track-progress');

      // Step 1: Email validation + Enter advance
      expect(getProgressEl()).toHaveAttribute('data-step', '1');
      expect(getProgressEl()).not.toHaveAttribute('style');
      const emailInput = screen.getByPlaceholderText('name@example.com');
      expect(emailInput).toHaveFocus();

      await user.type(emailInput, 'not-an-email{Enter}');
      expect(
        screen.getByText(/please enter a valid email address/i),
      ).toBeInTheDocument();
      expect(getProgressEl()).toHaveAttribute('data-step', '1');

      await user.clear(emailInput);
      await user.type(emailInput, 'jane.doe@fleet.io{Enter}');

      // Step 2: First Name
      expect(getProgressEl()).toHaveAttribute('data-step', '2');
      const firstNameInput = screen.getByPlaceholderText('Jane');
      expect(firstNameInput).toHaveFocus();
      await user.type(firstNameInput, 'Jane{Enter}');

      // Step 3: Last Name
      expect(getProgressEl()).toHaveAttribute('data-step', '3');
      const lastNameInput = screen.getByPlaceholderText('Doe');
      expect(lastNameInput).toHaveFocus();
      await user.type(lastNameInput, 'Doe{Enter}');

      // Step 4: Password validation (< 6 chars rejected)
      expect(getProgressEl()).toHaveAttribute('data-step', '4');
      const passwordInput = screen.getByPlaceholderText('Minimum 6 characters');
      expect(passwordInput).toHaveFocus();

      await user.type(passwordInput, '12345{Enter}');
      expect(
        screen.getByText(/password must be at least 6 characters/i),
      ).toBeInTheDocument();
      expect(getProgressEl()).toHaveAttribute('data-step', '4');

      await user.clear(passwordInput);
      await user.type(passwordInput, 'SecurePass123{Enter}');

      // Verify sessionStorage persisted non-sensitive fields ONLY (no passwords!)
      const rawSignupState = window.sessionStorage.getItem('signup_state');
      expect(rawSignupState).not.toBeNull();
      expect(rawSignupState).not.toContain('SecurePass123');
      expect(rawSignupState).not.toContain('Password');
      expect(JSON.parse(rawSignupState ?? '{}')).toEqual({
        CurrentStep: 5,
        Email: 'jane.doe@fleet.io',
        FirstName: 'Jane',
        LastName: 'Doe',
      });

      // Step 5: Confirm Password mismatch then match + Enter submit
      expect(getProgressEl()).toHaveAttribute('data-step', '5');
      const confirmInput = screen.getByPlaceholderText('Re-enter password');
      expect(confirmInput).toHaveFocus();

      await user.type(confirmInput, 'DifferentPass{Enter}');
      expect(
        screen.getByText(/the passwords do not match/i),
      ).toBeInTheDocument();

      await user.clear(confirmInput);
      await user.type(confirmInput, 'SecurePass123{Enter}');

      await waitFor(() => {
        expect(
          screen.getByRole('heading', { name: /fleet dashboard/i }),
        ).toBeInTheDocument();
      });

      expect(capturedBody).toEqual({
        email: 'jane.doe@fleet.io',
        password: 'SecurePass123',
        firstName: 'Jane',
        lastName: 'Doe',
      });
      expect(window.sessionStorage.getItem('signup_state')).toBeNull();
    });

    it('restores CurrentStep, Email, FirstName, and LastName from sessionStorage without restoring passwords', async () => {
      window.sessionStorage.setItem(
        'signup_state',
        JSON.stringify({
          CurrentStep: 3,
          Email: 'restored@fleet.io',
          FirstName: 'Alex',
          LastName: 'Rivera',
          Password: 'should-be-ignored',
        }),
      );

      const user = userEvent.setup();
      renderWithProviders(<AppRoutes />, { initialEntries: ['/signup'] });

      const lastNameInput = screen.getByPlaceholderText('Doe');
      expect(lastNameInput).toHaveValue('Rivera');

      // Advance to Step 4 and verify password input is empty
      await user.click(screen.getByRole('button', { name: /next/i }));
      const passwordInput = screen.getByPlaceholderText('Minimum 6 characters');
      expect(passwordInput).toHaveValue('');

      // Navigate back to Step 2 and Step 1 to confirm restored values
      await user.click(screen.getByRole('button', { name: /previous/i }));
      await user.click(screen.getByRole('button', { name: /previous/i }));
      expect(screen.getByPlaceholderText('Jane')).toHaveValue('Alex');

      await user.click(screen.getByRole('button', { name: /previous/i }));
      expect(screen.getByPlaceholderText('name@example.com')).toHaveValue(
        'restored@fleet.io',
      );
    });
  });

  describe('ProtectedRoute', () => {
    it('renders AccessDenied when navigating to /inventory unauthenticated', () => {
      renderWithProviders(<AppRoutes />, { initialEntries: ['/inventory'] });

      expect(
        screen.getByRole('heading', { name: /access denied/i }),
      ).toBeInTheDocument();
      expect(
        screen.getByText(/you need to sign in to access this resource/i),
      ).toBeInTheDocument();
    });

    it('renders protected Inventory workspace when authenticated', async () => {
      renderWithProviders(<AppRoutes />, {
        initialEntries: ['/inventory'],
        initialSession: AUTHENTICATED_SESSION,
      });

      expect(
        await screen.findByRole('heading', { name: 'Inventory Management' }),
      ).toBeInTheDocument();
    });
  });

  describe('MainLayout & NavMenu (GAP-07, M4-003, D-04)', () => {
    it('hides sidebar when unauthenticated and renders logo + Sign In / Sign Up links', () => {
      renderWithProviders(<AppRoutes />, { initialEntries: ['/'] });

      expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
      const brandLogo = screen.getByAltText('FleetNexus');
      expect(brandLogo).toHaveAttribute('src', '/images/logo_name.png');
      expect(brandLogo.closest('a')).toHaveAttribute('href', '/');

      expect(screen.getByRole('link', { name: /sign in/i })).toHaveAttribute(
        'href',
        '/login',
      );
      expect(screen.getByRole('link', { name: /sign up/i })).toHaveAttribute(
        'href',
        '/signup',
      );
    });

    it('renders sidebar with accessible M4-003 toggle, omits /carriers (D-04), and supports logout', async () => {
      const user = userEvent.setup();
      renderWithProviders(<AppRoutes />, {
        initialEntries: ['/inventory'],
        initialSession: AUTHENTICATED_SESSION,
      });

      // Sidebar is visible when authenticated
      const sidebar = screen.getByRole('complementary');
      expect(sidebar).toBeInTheDocument();

      // D-04: /carriers (Top Carriers) MUST be omitted
      expect(
        screen.queryByRole('link', { name: /top carriers/i }),
      ).not.toBeInTheDocument();
      expect(screen.getByRole('link', { name: /^home$/i })).toHaveAttribute(
        'href',
        '/',
      );
      const inventoryLink = screen.getByRole('link', { name: /^inventory$/i });
      expect(inventoryLink).toHaveAttribute('href', '/inventory');
      expect(inventoryLink).toHaveAttribute('aria-current', 'page');

      // M4-003: Mobile toggle button aria-label, aria-controls, and aria-expanded toggle
      const toggleBtn = screen.getByRole('button', {
        name: /toggle navigation/i,
      });
      expect(toggleBtn).toHaveAttribute('type', 'button');
      expect(toggleBtn).toHaveAttribute('aria-controls', 'sidebar-nav-menu');
      expect(toggleBtn).toHaveAttribute('aria-expanded', 'false');

      await user.click(toggleBtn);
      expect(toggleBtn).toHaveAttribute('aria-expanded', 'true');

      await user.click(toggleBtn);
      expect(toggleBtn).toHaveAttribute('aria-expanded', 'false');

      // Top bar displays user email and Log Out button
      expect(screen.getAllByText('testuser@demo.com').length).toBeGreaterThan(
        0,
      );
      const logoutButtons = screen.getAllByRole('button', { name: /log out/i });
      await user.click(logoutButtons[0]);

      await waitFor(() => {
        expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
      });
      expect(window.localStorage.getItem('auth_session')).toBeNull();
    });
  });
});
