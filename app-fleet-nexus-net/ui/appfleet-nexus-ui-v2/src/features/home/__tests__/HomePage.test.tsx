import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { AppRoutes } from '@/App';
import {
  MOCK_ACCESS_TOKEN,
  MOCK_USER_ID,
  mockDashboardKpis,
} from '@/test/mocks/handlers';
import { server } from '@/test/mocks/server';
import { renderWithProviders } from '@/test/testUtils';
import { ALPHA_ROADBLOCK_OPTIONS } from '@/types/alpha.types';
import type { AuthSession } from '@/types/auth.types';

const AUTHENTICATED_SESSION: AuthSession = {
  accessToken: MOCK_ACCESS_TOKEN,
  refreshToken: 'mock-refresh-token',
  email: 'testuser@demo.com',
  userId: MOCK_USER_ID,
};

describe('HomePage Dual-Mode (LandingView & DashboardView — TASK-007)', () => {
  describe('Unauthenticated LandingView (ADR-019, GAP-03, GAP-08)', () => {
    it('renders LandingView hero, validates roadblocks & Other textarea, submits /api/alpha/register, and persists localStorage keys', async () => {
      let capturedPayload: Record<string, unknown> | null = null;
      server.use(
        http.post('*/api/alpha/register', async ({ request }) => {
          capturedPayload = (await request.json()) as Record<string, unknown>;
          return HttpResponse.json({ success: true });
        }),
      );

      const user = userEvent.setup();
      const { container } = renderWithProviders(<AppRoutes />, {
        initialEntries: ['/'],
      });

      // Hero & Step 1
      expect(
        screen.getByRole('heading', {
          name: /the ultimate fleet companion is being built/i,
        }),
      ).toBeInTheDocument();
      expect(container.querySelector('.alpha-progress')).toHaveAttribute(
        'data-step',
        '1',
      );
      expect(container.querySelector('[style]')).toBeNull();

      await user.click(screen.getByRole('button', { name: /^here$/i }));

      // Step 2: All 10 roadblock option buttons accessible with aria-pressed
      expect(container.querySelector('.alpha-progress')).toHaveAttribute(
        'data-step',
        '2',
      );
      for (const option of ALPHA_ROADBLOCK_OPTIONS) {
        const optionBtn = screen.getByRole('button', {
          name: new RegExp(option.title, 'i'),
        });
        expect(optionBtn).toHaveAttribute('type', 'button');
        expect(optionBtn).toHaveAttribute('aria-pressed', 'false');
      }

      // Attempt advancing without selecting any roadblock
      await user.click(screen.getByRole('button', { name: /join alpha/i }));
      expect(
        screen.getByText(/please select at least one roadblock first/i),
      ).toBeInTheDocument();

      // Select "Maintenance" and "Other Challenge"
      const maintenanceBtn = screen.getByRole('button', {
        name: /maintenance/i,
      });
      const otherBtn = screen.getByRole('button', {
        name: /other challenge/i,
      });
      await user.click(maintenanceBtn);
      await user.click(otherBtn);
      expect(maintenanceBtn).toHaveAttribute('aria-pressed', 'true');
      expect(otherBtn).toHaveAttribute('aria-pressed', 'true');

      // Custom textarea appears and is required when Other is selected
      const customTextarea = screen.getByLabelText(
        /specify your main roadblock/i,
      );
      expect(customTextarea).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: /join alpha/i }));
      expect(
        screen.getByText(/please specify your custom roadblock/i),
      ).toBeInTheDocument();

      await user.type(customTextarea, 'Dispatch scheduling delays');
      await user.click(screen.getByRole('button', { name: /join alpha/i }));

      // Step 3: Business email validation & submission
      expect(container.querySelector('.alpha-progress')).toHaveAttribute(
        'data-step',
        '3',
      );
      const emailInput = screen.getByPlaceholderText(
        /enter your business email/i,
      );
      await user.type(emailInput, 'invalid-email');
      await user.click(screen.getByRole('button', { name: /^submit$/i }));

      expect(
        screen.getByText(/please enter a valid business email address/i),
      ).toBeInTheDocument();

      await user.clear(emailInput);
      await user.type(emailInput, 'ops@acme-fleet.com');
      await user.click(screen.getByRole('button', { name: /^submit$/i }));

      // Step 4: Success state & localStorage persistence
      await waitFor(() => {
        expect(
          screen.getByRole('heading', { name: /alpha access secured!/i }),
        ).toBeInTheDocument();
      });

      expect(capturedPayload).toEqual({
        email: 'ops@acme-fleet.com',
        roadblocks: ['Maintenance', 'Other'],
        customRoadblock: 'Dispatch scheduling delays',
      });

      expect(
        window.localStorage.getItem('fleetnexus_alpha_registered'),
      ).toBe('true');
      expect(window.localStorage.getItem('fleetnexus_alpha_email')).toBe(
        'ops@acme-fleet.com',
      );
      expect(window.localStorage.getItem('fleetnexus_alpha_roadblock')).toBe(
        'Maintenance, Dispatch scheduling delays',
      );
      expect(
        screen.getByText(/Maintenance, Dispatch scheduling delays/i),
      ).toBeInTheDocument();
    });

    it('restores Step 4 on revisit from localStorage and clears keys on reset', async () => {
      window.localStorage.setItem('fleetnexus_alpha_registered', 'true');
      window.localStorage.setItem(
        'fleetnexus_alpha_email',
        'owner@smallfleet.com',
      );
      window.localStorage.setItem(
        'fleetnexus_alpha_roadblock',
        'High Costs, Fuel Tracking',
      );

      const user = userEvent.setup();
      renderWithProviders(<AppRoutes />, { initialEntries: ['/'] });

      expect(
        screen.getByRole('heading', { name: /alpha access secured!/i }),
      ).toBeInTheDocument();
      expect(screen.getByText('owner@smallfleet.com')).toBeInTheDocument();
      expect(screen.getByText(/High Costs, Fuel Tracking/i)).toBeInTheDocument();

      await user.click(
        screen.getByRole('button', {
          name: /submit another roadblock \/ email/i,
        }),
      );

      expect(
        screen.queryByRole('heading', { name: /alpha access secured!/i }),
      ).not.toBeInTheDocument();
      expect(
        window.localStorage.getItem('fleetnexus_alpha_registered'),
      ).toBeNull();
      expect(window.localStorage.getItem('fleetnexus_alpha_email')).toBeNull();
      expect(
        window.localStorage.getItem('fleetnexus_alpha_roadblock'),
      ).toBeNull();
    });
  });

  describe('Authenticated DashboardView (ADR-015, ADR-016, GAP-08)', () => {
    it('fetches /api/dashboard/kpis, renders all 5 KPI tiles with semantic classes (zero inline styles), and supports dismissible module banner', async () => {
      const user = userEvent.setup();
      const { container } = renderWithProviders(<AppRoutes />, {
        initialEntries: ['/'],
        initialSession: AUTHENTICATED_SESSION,
      });

      expect(
        screen.getByRole('heading', { name: /fleet dashboard/i }),
      ).toBeInTheDocument();

      // Wait for all 5 KPI tiles to load
      await waitFor(() => {
        expect(screen.getByText('$5,420.50')).toBeInTheDocument();
      });

      const inventoryTile = screen.getByRole('region', {
        name: /inventory kpi/i,
      });
      const maintenanceTile = screen.getByRole('region', {
        name: /maintenance kpi/i,
      });
      const fuelTile = screen.getByRole('region', { name: /fuel kpi/i });
      const registrationTile = screen.getByRole('region', {
        name: /registration kpi/i,
      });
      const driversTile = screen.getByRole('region', {
        name: /drivers & safety kpi/i,
      });

      expect(within(inventoryTile).getByText('8')).toBeInTheDocument();
      expect(within(maintenanceTile).getByText('5 / 2 / 1')).toBeInTheDocument();
      expect(within(fuelTile).getByText('14.8 MPG')).toBeInTheDocument();
      expect(within(registrationTile).getByText('6 / 1')).toBeInTheDocument();
      expect(within(driversTile).getByText('92%')).toBeInTheDocument();

      // Verify zero inline styles and semantic purple/teal classes
      expect(container.querySelector('[style]')).toBeNull();
      expect(container.querySelector('.accent-purple')).not.toBeNull();
      expect(container.querySelector('.bg-purple-light')).not.toBeNull();
      expect(container.querySelector('.text-purple')).not.toBeNull();
      expect(container.querySelector('.accent-teal')).not.toBeNull();
      expect(container.querySelector('.bg-teal-light')).not.toBeNull();
      expect(container.querySelector('.text-teal')).not.toBeNull();
      expect(container.querySelector('.badge-teal-light')).not.toBeNull();

      // Dismissible upcoming-module banner
      await user.click(screen.getByRole('button', { name: /view schedule/i }));
      expect(
        screen.getByText(/service schedule.*under active development/i),
      ).toBeInTheDocument();

      await user.click(
        screen.getByRole('button', { name: /dismiss notification/i }),
      );
      expect(
        screen.queryByText(/service schedule.*under active development/i),
      ).not.toBeInTheDocument();
    });

    it('renders zero-vehicle empty states inside all 5 KPI tiles when fleet is empty', async () => {
      server.use(
        http.get('*/api/dashboard/kpis', () =>
          HttpResponse.json({
            calculatedAt: '2026-12-23T12:00:00Z',
            inventory: {
              totalCount: 0,
              activeCount: 0,
              maintenanceCount: 0,
              inactiveCount: 0,
            },
            maintenance: {
              inCompliance: 0,
              comingDue: 0,
              outOfCompliance: 0,
            },
            fuel: {
              totalCost: 0,
              averageMpg: 0,
              costPerMile: 0,
              percentageChange: 0,
            },
            registration: {
              active: 0,
              inProgress: 0,
              expiringSoon: 0,
              expired: 0,
            },
            drivers: {
              totalDrivers: 0,
              activeDrivers: 0,
              expiredLicenses: 0,
              averageSafetyScore: 0,
            },
          }),
        ),
      );

      renderWithProviders(<AppRoutes />, {
        initialEntries: ['/'],
        initialSession: AUTHENTICATED_SESSION,
      });

      await waitFor(() => {
        expect(screen.getByText(/no vehicles in fleet/i)).toBeInTheDocument();
      });

      expect(screen.getByText(/no schedule active/i)).toBeInTheDocument();
      expect(screen.getByText(/no fuel logs/i)).toBeInTheDocument();
      expect(screen.getByText(/no registrations logged/i)).toBeInTheDocument();
      expect(screen.getByText(/no drivers assigned/i)).toBeInTheDocument();
    });

    it('renders error retry state when /api/dashboard/kpis fails and recovers on Try Again', async () => {
      let attempt = 0;
      server.use(
        http.get('*/api/dashboard/kpis', () => {
          attempt += 1;
          if (attempt === 1) {
            return HttpResponse.json(
              { message: 'Database connection temporarily unavailable.' },
              { status: 500 },
            );
          }
          return HttpResponse.json(mockDashboardKpis);
        }),
      );

      const user = userEvent.setup();
      renderWithProviders(<AppRoutes />, {
        initialEntries: ['/'],
        initialSession: AUTHENTICATED_SESSION,
      });

      await waitFor(() => {
        expect(
          screen.getByRole('heading', { name: /failed to load dashboard/i }),
        ).toBeInTheDocument();
      });
      expect(
        screen.getByText('Database connection temporarily unavailable.'),
      ).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: /try again/i }));

      await waitFor(() => {
        expect(screen.getByText('$5,420.50')).toBeInTheDocument();
      });
      expect(attempt).toBe(2);
    });
  });
});
