import { http, HttpResponse } from 'msw';

function encodeBase64Url(value: string): string {
  return btoa(value).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function createMockJwt(payload: Record<string, unknown>): string {
  const header = encodeBase64Url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = encodeBase64Url(JSON.stringify(payload));
  return `${header}.${body}.mock-signature`;
}

export const MOCK_USER_ID = '11111111-1111-1111-1111-111111111111';
export const MOCK_VEHICLE_ID = '22222222-2222-2222-2222-222222222222';
export const MOCK_CONTACT_ID = '33333333-3333-3333-3333-333333333333';
export const MOCK_ASSIGNMENT_ID = '44444444-4444-4444-4444-444444444444';

export const MOCK_ACCESS_TOKEN = createMockJwt({
  sub: MOCK_USER_ID,
  email: 'testuser@demo.com',
  role: 'Admin',
  exp: 4102444800,
});

export const mockAuthResponse = {
  accessToken: MOCK_ACCESS_TOKEN,
  refreshToken: 'mock-refresh-token',
  userId: MOCK_USER_ID,
  email: 'testuser@demo.com',
};

export const mockDashboardKpis = {
  calculatedAt: '2026-12-23T12:00:00Z',
  inventory: {
    totalCount: 8,
    activeCount: 5,
    maintenanceCount: 2,
    inactiveCount: 1,
  },
  maintenance: {
    inCompliance: 5,
    comingDue: 2,
    outOfCompliance: 1,
  },
  fuel: {
    totalCost: 5420.5,
    averageMpg: 14.8,
    costPerMile: 0.28,
    percentageChange: 4.2,
  },
  registration: {
    active: 6,
    inProgress: 1,
    expiringSoon: 1,
    expired: 0,
  },
  drivers: {
    totalDrivers: 6,
    activeDrivers: 6,
    expiredLicenses: 0,
    averageSafetyScore: 92,
  },
};

export const mockVehicleAssignments = [
  {
    id: MOCK_ASSIGNMENT_ID,
    vehicleId: MOCK_VEHICLE_ID,
    vehicleUnitNumber: '201',
    contactId: MOCK_CONTACT_ID,
    contactFullName: 'Alex Rivera',
    associationRole: 'Driver',
    isPrimary: true,
    assignedDate: '2026-10-01T08:00:00Z',
  },
];

export const mockVehicleDetail = {
  id: MOCK_VEHICLE_ID,
  unitNumber: '201',
  vin: '1GCWGAFP0M1123456',
  make: 'Chevrolet',
  model: 'Express 2500',
  year: 2021,
  licensePlate: 'TX-V1234A',
  licenseState: 'TX',
  type: 'Van',
  status: 'Active',
  primaryGarageAddress: '100 Main St, Austin, TX, 78701',
  assignedContacts: mockVehicleAssignments,
  contactAddresses: [
    {
      id: '55555555-5555-5555-5555-555555555555',
      label: 'Garage',
      isPrimary: true,
      addressLine1: '100 Main St',
      addressLine2: null,
      addressLine3: null,
      addressLine4: null,
      city: 'Austin',
      state: 'TX',
      postalCode: '78701',
      country: 'USA',
    },
  ],
  contactPhones: [],
};

export const mockContactSummary = {
  id: MOCK_CONTACT_ID,
  uniqueId: 'DRV-001',
  fullName: 'Alex Rivera',
  contactType: 'Driver',
  status: 'Active',
  primaryPhone: '512-555-0101',
  primaryEmail: 'alex.rivera@demo.com',
  primaryAddress: '200 Congress Ave, Austin, TX, 78701',
  assignedVehicleCount: 1,
};

export const mockContactDetail = {
  ...mockContactSummary,
  firstName: 'Alex',
  middleName: null,
  lastName: 'Rivera',
  jobTitle: 'Senior Fleet Driver',
  licenseNumber: 'TX-CDL-987654',
  licenseState: 'TX',
  licenseExpirationDate: '2028-06-30',
  medicalCertExpirationDate: '2027-12-31',
  emergencyContactName: 'Sam Rivera',
  emergencyContactPhone: '512-555-0199',
  notes: 'Primary Austin route driver.',
  phones: [
    {
      id: '66666666-6666-6666-6666-666666666666',
      label: 'Mobile',
      isPrimary: true,
      phoneNumber: '512-555-0101',
    },
  ],
  emails: [
    {
      id: '77777777-7777-7777-7777-777777777777',
      label: 'Work',
      isPrimary: true,
      emailAddress: 'alex.rivera@demo.com',
    },
  ],
  addresses: [
    {
      id: '88888888-8888-8888-8888-888888888888',
      label: 'Home',
      isPrimary: true,
      addressLine1: '200 Congress Ave',
      addressLine2: null,
      addressLine3: null,
      addressLine4: null,
      city: 'Austin',
      state: 'TX',
      postalCode: '78701',
      country: 'USA',
    },
  ],
  vehicleAssignments: mockVehicleAssignments,
};

export const mockContactKpis = {
  totalContacts: 6,
  activeDrivers: 5,
  licensesExpiringIn30Days: 1,
};

export const handlers = [
  // Health
  http.get('*/api/health', () =>
    HttpResponse.json({
      status: 'healthy',
      timestamp: '2026-12-23T12:00:00Z',
    }),
  ),

  // Auth
  http.post('*/api/auth/login', () => HttpResponse.json(mockAuthResponse)),
  http.post('*/api/auth/signup', () => HttpResponse.json(mockAuthResponse)),
  http.post('*/api/auth/refresh', () => HttpResponse.json(mockAuthResponse)),
  http.post('*/api/auth/logout', () =>
    HttpResponse.json({ message: 'Logged out successfully' }),
  ),

  // Alpha waitlist
  http.post('*/api/alpha/register', () => HttpResponse.json({ success: true })),

  // Dashboard KPIs
  http.get('*/api/dashboard/kpis', () => HttpResponse.json(mockDashboardKpis)),

  // Vehicles
  http.get('*/api/vehicles', () => HttpResponse.json([mockVehicleDetail])),
  http.get('*/api/vehicles/:id', ({ params }) =>
    HttpResponse.json({
      ...mockVehicleDetail,
      id: String(params.id),
    }),
  ),
  http.post('*/api/vehicles', () =>
    HttpResponse.json({ id: MOCK_VEHICLE_ID }, { status: 201 }),
  ),
  http.put('*/api/vehicles/:id', ({ params }) =>
    HttpResponse.json({ id: String(params.id) }),
  ),
  http.delete('*/api/vehicles/:id', () => HttpResponse.json({ success: true })),
  http.post('*/api/vehicles/:id/reassign', () =>
    HttpResponse.json(mockVehicleAssignments),
  ),

  // Contacts (summary route MUST precede :id route)
  http.get('*/api/contacts/summary', () => HttpResponse.json(mockContactKpis)),
  http.get('*/api/contacts', () => HttpResponse.json([mockContactSummary])),
  http.get('*/api/contacts/:id', ({ params }) =>
    HttpResponse.json({
      ...mockContactDetail,
      id: String(params.id),
    }),
  ),
  http.post('*/api/contacts', () =>
    HttpResponse.json(mockContactDetail, { status: 201 }),
  ),
  http.put('*/api/contacts/:id', ({ params }) =>
    HttpResponse.json({
      ...mockContactDetail,
      id: String(params.id),
    }),
  ),
  http.delete('*/api/contacts/:id', () => HttpResponse.json({ success: true })),

  // Legacy carriers (optional per D-04)
  http.get('*/api/carriers/top', () =>
    HttpResponse.json({ success: true, count: 0, data: [] }),
  ),
];
