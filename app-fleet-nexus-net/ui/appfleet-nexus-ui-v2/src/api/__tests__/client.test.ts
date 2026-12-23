import { http, HttpResponse } from 'msw';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { registerAlpha } from '@/api/alpha.api';
import { login } from '@/api/auth.api';
import {
  ApiError,
  apiRequest,
  setTokenProvider,
  setUnauthorizedHandler,
} from '@/api/client';
import { deleteContact } from '@/api/contacts.api';
import { getDashboardKpis } from '@/api/dashboard.api';
import { getHealth } from '@/api/health.api';
import { alphaStep2Schema } from '@/schemas/alpha.schema';
import { signupSchema } from '@/schemas/auth.schema';
import {
  contactUpsertSchema,
  toContactUpsertRequest,
} from '@/schemas/contact.schema';
import {
  toVehicleUpsertRequest,
  vehicleSchema,
} from '@/schemas/vehicle.schema';
import { MOCK_CONTACT_ID } from '@/test/mocks/handlers';
import { server } from '@/test/mocks/server';
import {
  formatContactType,
  formatCurrency,
  getCdlComplianceStatus,
  getInitials,
} from '@/utils/formatters';
import {
  isValidUsStateCode,
  normalizeUsState,
  US_STATES,
} from '@/utils/usStates';

afterEach(() => {
  setTokenProvider(null);
  setUnauthorizedHandler(null);
});

describe('API client (src/api/client.ts)', () => {
  describe('4-shape error normalizer (GAP-05)', () => {
    it('parses Shape 1: ASP.NET Core ValidationProblemDetails with fieldErrors', async () => {
      server.use(
        http.post('*/api/vehicles', () =>
          HttpResponse.json(
            {
              title: 'One or more validation errors occurred.',
              status: 400,
              errors: {
                UnitNumber: ['Unit Number is required.'],
                LicenseState: ['License State must be a 2-letter abbreviation.'],
              },
            },
            { status: 400 },
          ),
        ),
      );

      let caught: unknown;
      try {
        await apiRequest('/api/vehicles', {
          method: 'POST',
          body: {},
        });
      } catch (err) {
        caught = err;
      }

      expect(caught).toBeInstanceOf(ApiError);
      const apiErr = caught as ApiError;
      expect(apiErr.status).toBe(400);
      expect(apiErr.message).toBe(
        'Unit Number is required. License State must be a 2-letter abbreviation.',
      );
      expect(apiErr.fieldErrors).toEqual({
        UnitNumber: ['Unit Number is required.'],
        LicenseState: ['License State must be a 2-letter abbreviation.'],
      });
    });

    it('parses Shape 2: standard domain error { message } including 409 Conflict (I-005)', async () => {
      const conflictMessage =
        'This contact is the sole active contact on one or more vehicles and cannot be deleted. Please assign another contact to those vehicles first.';

      server.use(
        http.delete('*/api/contacts/:id', () =>
          HttpResponse.json({ message: conflictMessage }, { status: 409 }),
        ),
      );

      let caught: unknown;
      try {
        await deleteContact(MOCK_CONTACT_ID);
      } catch (err) {
        caught = err;
      }

      expect(caught).toBeInstanceOf(ApiError);
      const apiErr = caught as ApiError;
      expect(apiErr.status).toBe(409);
      expect(apiErr.message).toBe(conflictMessage);
      expect(apiErr.fieldErrors).toBeUndefined();
    });

    it('parses Shape 3: Alpha waitlist error { error }', async () => {
      server.use(
        http.post('*/api/alpha/register', () =>
          HttpResponse.json(
            { error: 'Please enter a valid business email address.' },
            { status: 400 },
          ),
        ),
      );

      let caught: unknown;
      try {
        await registerAlpha({
          email: 'invalid',
          roadblocks: ['High Costs'],
        });
      } catch (err) {
        caught = err;
      }

      expect(caught).toBeInstanceOf(ApiError);
      const apiErr = caught as ApiError;
      expect(apiErr.status).toBe(400);
      expect(apiErr.message).toBe('Please enter a valid business email address.');
    });

    it('parses Shape 4: envelope { success: false, message } and non-JSON fallbacks', async () => {
      server.use(
        http.get('*/api/envelope-fail', () =>
          HttpResponse.json(
            { success: false, message: 'Custom envelope failure.' },
            { status: 422 },
          ),
        ),
        http.get('*/api/plain-text-fail', () =>
          new HttpResponse('Service temporarily unavailable', {
            status: 503,
            headers: { 'Content-Type': 'text/plain' },
          }),
        ),
        http.get('*/api/html-fail', () =>
          new HttpResponse('<!DOCTYPE html><html><body>502 Bad Gateway</body></html>', {
            status: 502,
            headers: { 'Content-Type': 'text/html' },
          }),
        ),
      );

      await expect(apiRequest('/api/envelope-fail')).rejects.toMatchObject({
        status: 422,
        message: 'Custom envelope failure.',
      });

      await expect(apiRequest('/api/plain-text-fail')).rejects.toMatchObject({
        status: 503,
        message: 'Service temporarily unavailable',
      });

      await expect(apiRequest('/api/html-fail')).rejects.toMatchObject({
        status: 502,
        message: 'An internal server error occurred. Please try again later.',
      });
    });
  });

  describe('Auth headers, 401 interceptor, 204 responses, and /api/health', () => {
    it('injects Authorization Bearer header on authenticated calls and omits it when skipAuth is true', async () => {
      const capturedHeaders: Record<string, string | null> = {};

      server.use(
        http.get('*/api/dashboard/kpis', ({ request }) => {
          capturedHeaders.protected = request.headers.get('authorization');
          return HttpResponse.json({
            calculatedAt: '2026-12-23T12:00:00Z',
            inventory: { totalCount: 0, activeCount: 0, maintenanceCount: 0, inactiveCount: 0 },
            maintenance: { inCompliance: 0, comingDue: 0, outOfCompliance: 0 },
            fuel: { totalCost: 0, averageMpg: 0, costPerMile: 0, percentageChange: 0 },
            registration: { active: 0, inProgress: 0, expiringSoon: 0, expired: 0 },
            drivers: { totalDrivers: 0, activeDrivers: 0, expiredLicenses: 0, averageSafetyScore: 0 },
          });
        }),
        http.post('*/api/auth/login', ({ request }) => {
          capturedHeaders.login = request.headers.get('authorization');
          return HttpResponse.json({
            accessToken: 'new-token',
            refreshToken: 'refresh-token',
            userId: '11111111-1111-1111-1111-111111111111',
            email: 'testuser@demo.com',
          });
        }),
      );

      setTokenProvider(() => 'secret-jwt-token');

      await getDashboardKpis();
      await login({ email: 'testuser@demo.com', password: 'password123' });

      expect(capturedHeaders.protected).toBe('Bearer secret-jwt-token');
      expect(capturedHeaders.login).toBeNull();
    });

    it('invokes unauthorized handler on 401 for protected routes but NOT on skipAuth login', async () => {
      const onUnauthorized = vi.fn();
      setUnauthorizedHandler(onUnauthorized);
      setTokenProvider(() => 'expired-jwt');

      server.use(
        http.get('*/api/dashboard/kpis', () =>
          HttpResponse.json({ message: 'Unauthorized' }, { status: 401 }),
        ),
        http.post('*/api/auth/login', () =>
          HttpResponse.json({ message: 'Invalid credentials' }, { status: 401 }),
        ),
      );

      await expect(
        login({ email: 'testuser@demo.com', password: 'wrong' }),
      ).rejects.toThrow(ApiError);
      expect(onUnauthorized).not.toHaveBeenCalled();

      await expect(getDashboardKpis()).rejects.toThrow(ApiError);
      expect(onUnauthorized).toHaveBeenCalledTimes(1);
    });

    it('handles 204 No Content responses gracefully without JSON parse failure', async () => {
      server.use(
        http.delete('*/api/empty-delete', () => new HttpResponse(null, { status: 204 })),
      );

      const result = await apiRequest<void>('/api/empty-delete', {
        method: 'DELETE',
      });
      expect(result).toBeUndefined();
    });

    it('fetches GET /api/health successfully', async () => {
      const health = await getHealth();
      expect(health).toEqual({
        status: 'healthy',
        timestamp: '2026-12-23T12:00:00Z',
      });
    });
  });
});

describe('US state normalizer (src/utils/usStates.ts)', () => {
  it('contains all 50 US states plus District of Columbia (51 total)', () => {
    expect(US_STATES).toHaveLength(51);
  });

  it('normalizes full state names and case variations to 2-letter USPS codes', () => {
    expect(normalizeUsState('Texas')).toBe('TX');
    expect(normalizeUsState('  texas ')).toBe('TX');
    expect(normalizeUsState('tx')).toBe('TX');
    expect(normalizeUsState('District of Columbia')).toBe('DC');
    expect(normalizeUsState('new york')).toBe('NY');
    expect(normalizeUsState('')).toBe('');
    expect(normalizeUsState(null)).toBe('');
  });

  it('validates 2-letter US state codes accurately', () => {
    expect(isValidUsStateCode('TX')).toBe(true);
    expect(isValidUsStateCode('dc')).toBe(true);
    expect(isValidUsStateCode('ZZ')).toBe(false);
    expect(isValidUsStateCode('Texas')).toBe(false);
    expect(isValidUsStateCode('')).toBe(false);
  });
});

describe('Formatters & CDL compliance (src/utils/formatters.ts)', () => {
  it('computes INV-009 CDL compliance boundary dates without timezone shift bugs', () => {
    // Reference UTC date: 2026-06-15
    const refDate = new Date('2026-06-15T23:30:00Z');

    // Expired: < today (2026-06-14)
    const expired = getCdlComplianceStatus('2026-06-14', refDate);
    expect(expired.status).toBe('expired');
    expect(expired.badgeVariant).toBe('danger');
    expect(expired.label).toBe('CDL Expired (2026-06-14)');
    expect(expired.daysUntilExpiration).toBe(-1);

    // Boundary: today (diff = 0) -> expiring_soon
    const today = getCdlComplianceStatus('2026-06-15', refDate);
    expect(today.status).toBe('expiring_soon');
    expect(today.badgeVariant).toBe('warning');
    expect(today.label).toBe('CDL Expires Soon (2026-06-15)');
    expect(today.daysUntilExpiration).toBe(0);

    // Boundary: +30 days (2026-07-15) -> expiring_soon
    const plus30 = getCdlComplianceStatus('2026-07-15', refDate);
    expect(plus30.status).toBe('expiring_soon');
    expect(plus30.badgeVariant).toBe('warning');
    expect(plus30.daysUntilExpiration).toBe(30);

    // Boundary: +31 days (2026-07-16) -> valid
    const plus31 = getCdlComplianceStatus('2026-07-16', refDate);
    expect(plus31.status).toBe('valid');
    expect(plus31.badgeVariant).toBe('success');
    expect(plus31.label).toBe('CDL Valid');
    expect(plus31.daysUntilExpiration).toBe(31);

    // Null -> none
    const none = getCdlComplianceStatus(null, refDate);
    expect(none.status).toBe('none');
    expect(none.badgeVariant).toBe('neutral');
    expect(none.label).toBe('No License On File');
    expect(none.daysUntilExpiration).toBeNull();
  });

  it('formats initials, contact types, and currency accurately', () => {
    expect(getInitials('Alex Rivera')).toBe('AR');
    expect(getInitials('Alex M Rivera')).toBe('AR');
    expect(getInitials('Alex')).toBe('AL');
    expect(getInitials('')).toBe('??');
    expect(formatContactType('FleetManager')).toBe('Fleet Manager');
    expect(formatContactType('Driver')).toBe('Driver');
    expect(formatCurrency(5420.5)).toBe('$5,420.50');
  });
});

describe('Zod domain schemas (src/schemas/)', () => {
  it('enforces vehicle I-002 contact guard, state normalization, and conditional garage address', () => {
    const missingContact = vehicleSchema.safeParse({
      unitNumber: '201',
      status: 'Active',
      assignedContacts: [],
    });
    expect(missingContact.success).toBe(false);

    const incompleteGarage = vehicleSchema.safeParse({
      unitNumber: '201',
      status: 'Active',
      assignedContacts: [
        { contactId: MOCK_CONTACT_ID, associationRole: 'Driver', isPrimary: true },
      ],
      garageAddressLine1: '100 Main St',
      garageCity: '',
      garageState: 'Texas',
      garagePostalCode: '78701',
    });
    expect(incompleteGarage.success).toBe(false);

    const valid = vehicleSchema.parse({
      unitNumber: '201',
      year: 2024,
      licenseState: 'Texas',
      status: 'Active',
      assignedContacts: [
        { contactId: MOCK_CONTACT_ID, associationRole: 'Driver', isPrimary: true },
      ],
      garageAddressLine1: '100 Main St',
      garageCity: 'Austin',
      garageState: 'Texas',
      garagePostalCode: '78701',
    });
    expect(valid.licenseState).toBe('TX');

    const payload = toVehicleUpsertRequest(valid);
    expect(payload.contactAddresses).toHaveLength(1);
    expect(payload.contactAddresses[0].state).toBe('TX');
  });

  it('enforces contact I-001 phone/address minimums and filters blank optional emails', () => {
    const validContact = contactUpsertSchema.parse({
      firstName: 'Alex',
      lastName: 'Rivera',
      contactType: 'Driver',
      status: 'Active',
      phones: [{ phoneNumber: '512-555-0101', label: 'Mobile', isPrimary: true }],
      addresses: [
        {
          addressLine1: '200 Congress Ave',
          city: 'Austin',
          state: 'Texas',
          postalCode: '78701',
          label: 'Home',
          isPrimary: true,
        },
      ],
      emails: [
        { emailAddress: '', label: 'Work', isPrimary: false },
        { emailAddress: 'alex@demo.com', label: 'Work', isPrimary: true },
      ],
      licenseState: 'california',
      licenseExpirationDate: '2028-06-30',
    });

    expect(validContact.licenseState).toBe('CA');
    expect(validContact.addresses[0].state).toBe('TX');

    const dto = toContactUpsertRequest(validContact);
    expect(dto.emails).toHaveLength(1);
    expect(dto.emails[0].emailAddress).toBe('alex@demo.com');
  });

  it('enforces alpha custom roadblock when Other is selected and signup password confirmation', () => {
    expect(
      alphaStep2Schema.safeParse({ roadblocks: ['Other'], customRoadblock: '  ' })
        .success,
    ).toBe(false);
    expect(
      alphaStep2Schema.safeParse({
        roadblocks: ['Other'],
        customRoadblock: 'Dispatch scheduling',
      }).success,
    ).toBe(true);

    expect(
      signupSchema.safeParse({
        email: 'user@demo.com',
        firstName: 'Jane',
        lastName: 'Doe',
        password: 'password123',
        confirmPassword: 'differentPassword',
      }).success,
    ).toBe(false);
  });
});
