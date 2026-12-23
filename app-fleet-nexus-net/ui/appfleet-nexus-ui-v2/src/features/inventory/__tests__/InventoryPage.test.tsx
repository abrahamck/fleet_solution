import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { AppRoutes } from '@/App';
import { InventoryPage } from '@/features/inventory/InventoryPage';
import {
  MOCK_ACCESS_TOKEN,
  MOCK_CONTACT_ID,
  MOCK_USER_ID,
  MOCK_VEHICLE_ID,
  mockContactSummary,
  mockVehicleDetail,
} from '@/test/mocks/handlers';
import { server } from '@/test/mocks/server';
import { renderWithProviders } from '@/test/testUtils';
import type { AuthSession } from '@/types/auth.types';

const AUTHENTICATED_SESSION: AuthSession = {
  accessToken: MOCK_ACCESS_TOKEN,
  refreshToken: 'mock-refresh-token',
  email: 'testuser@demo.com',
  userId: MOCK_USER_ID,
};

const TRAILER_ID = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1';
const SEDAN_ID = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa2';
const CONTACT_B_ID = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1';
const CONTACT_C_ID = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb2';

const trailerVehicle = {
  ...mockVehicleDetail,
  id: TRAILER_ID,
  unitNumber: '305',
  vin: '5XYZH4AG4JH000305',
  make: 'Great Dane',
  model: 'Champion',
  licensePlate: 'TX-T0305',
  type: 'Trailer',
  status: 'Maintenance',
  assignedContacts: [],
  contactAddresses: [],
};

const sedanVehicle = {
  ...mockVehicleDetail,
  id: SEDAN_ID,
  unitNumber: '410',
  vin: '3FA6P0H73JR000410',
  make: 'Ford',
  model: 'Fusion',
  licensePlate: 'TX-S0410',
  type: 'Sedan',
  status: 'Inactive',
  assignedContacts: [],
  contactAddresses: [],
};

const vendorContact = {
  ...mockContactSummary,
  id: CONTACT_B_ID,
  uniqueId: 'VND-220',
  fullName: 'Priya Shah',
  contactType: 'Vendor',
  status: 'Active',
  assignedVehicleCount: 0,
};

const inactiveManager = {
  ...mockContactSummary,
  id: CONTACT_C_ID,
  uniqueId: 'MGR-777',
  fullName: 'Morgan Lee',
  contactType: 'FleetManager',
  status: 'Inactive',
  assignedVehicleCount: 0,
};

function useMultiRecordHandlers() {
  server.use(
    http.get('*/api/vehicles', () =>
      HttpResponse.json([mockVehicleDetail, trailerVehicle, sedanVehicle]),
    ),
    http.get('*/api/contacts', () =>
      HttpResponse.json([mockContactSummary, vendorContact, inactiveManager]),
    ),
  );
}

function renderInventory() {
  return renderWithProviders(<InventoryPage />, {
    initialSession: AUTHENTICATED_SESSION,
  });
}

async function waitForVehicles() {
  await screen.findByRole('table', { name: 'Fleet vehicles' });
}

function dataRowCount(): number {
  // Subtract the header row.
  return screen.getAllByRole('row').length - 1;
}

describe('InventoryPage (TASK-010, ADR-020, I-005, GAP-06, GAP-08)', () => {
  describe('WAI-ARIA APG tabs', () => {
    it('exposes tablist semantics with live count badges and switches panels on click', async () => {
      const user = userEvent.setup();
      useMultiRecordHandlers();
      renderInventory();

      const tablist = screen.getByRole('tablist', {
        name: 'Inventory sections',
      });
      const vehiclesTab = within(tablist).getByRole('tab', {
        name: /Vehicles/,
      });
      const contactsTab = within(tablist).getByRole('tab', {
        name: /Contacts/,
      });

      expect(vehiclesTab).toHaveAttribute('id', 'tab-vehicles');
      expect(vehiclesTab).toHaveAttribute('aria-controls', 'panel-vehicles');
      expect(vehiclesTab).toHaveAttribute('aria-selected', 'true');
      expect(vehiclesTab).toHaveAttribute('tabindex', '0');
      expect(contactsTab).toHaveAttribute('id', 'tab-contacts');
      expect(contactsTab).toHaveAttribute('aria-controls', 'panel-contacts');
      expect(contactsTab).toHaveAttribute('aria-selected', 'false');
      expect(contactsTab).toHaveAttribute('tabindex', '-1');

      // Live count badges
      await waitFor(() => {
        expect(vehiclesTab).toHaveTextContent('3');
        expect(contactsTab).toHaveTextContent('3');
      });

      expect(
        screen.getByRole('tabpanel', { name: /Vehicles/ }),
      ).toHaveAttribute('id', 'panel-vehicles');

      await user.click(contactsTab);
      expect(contactsTab).toHaveAttribute('aria-selected', 'true');
      expect(vehiclesTab).toHaveAttribute('aria-selected', 'false');
      expect(
        screen.getByRole('tabpanel', { name: /Contacts/ }),
      ).toHaveAttribute('id', 'panel-contacts');
      expect(screen.queryByRole('button', { name: /Add Vehicle/ })).toBeNull();
      expect(
        screen.getByRole('button', { name: /Add Contact/ }),
      ).toBeInTheDocument();

      await user.click(vehiclesTab);
      expect(vehiclesTab).toHaveAttribute('aria-selected', 'true');
      expect(screen.getByRole('button', { name: /Add Vehicle/ })).toBeVisible();
    });

    it('supports ArrowRight / ArrowLeft / End / Home keyboard navigation and moves focus', async () => {
      const user = userEvent.setup();
      renderInventory();

      const vehiclesTab = screen.getByRole('tab', { name: /Vehicles/ });
      const contactsTab = screen.getByRole('tab', { name: /Contacts/ });

      vehiclesTab.focus();
      expect(vehiclesTab).toHaveFocus();

      await user.keyboard('{ArrowRight}');
      expect(contactsTab).toHaveAttribute('aria-selected', 'true');
      expect(contactsTab).toHaveFocus();
      expect(contactsTab).toHaveAttribute('tabindex', '0');
      expect(vehiclesTab).toHaveAttribute('tabindex', '-1');

      await user.keyboard('{ArrowLeft}');
      expect(vehiclesTab).toHaveAttribute('aria-selected', 'true');
      expect(vehiclesTab).toHaveFocus();

      await user.keyboard('{End}');
      expect(contactsTab).toHaveAttribute('aria-selected', 'true');
      expect(contactsTab).toHaveFocus();

      await user.keyboard('{Home}');
      expect(vehiclesTab).toHaveAttribute('aria-selected', 'true');
      expect(vehiclesTab).toHaveFocus();
    });
  });

  describe('VehiclesTab', () => {
    it('renders desktop table + mobile cards and filters instantly by search, status, type, then resets', async () => {
      const user = userEvent.setup();
      useMultiRecordHandlers();
      renderInventory();
      await waitForVehicles();

      expect(dataRowCount()).toBe(3);
      // Responsive mobile card markup is rendered alongside the table
      expect(
        screen.getByRole('heading', { level: 3, name: 'Unit 201' }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: 'Reassign Unit 201' }),
      ).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Reset' })).toBeNull();

      // Search (unitNumber / vin / make / model / licensePlate)
      const search = screen.getByRole('textbox', { name: 'Search vehicles' });
      await user.type(search, 'fusion');
      expect(dataRowCount()).toBe(1);
      expect(screen.getAllByText('Ford Fusion').length).toBeGreaterThan(0);

      await user.clear(search);
      await user.type(search, '5XYZH4AG4JH000305');
      expect(dataRowCount()).toBe(1);
      expect(screen.getAllByText('Great Dane Champion').length).toBeGreaterThan(
        0,
      );

      await user.click(screen.getByRole('button', { name: 'Reset' }));
      expect(search).toHaveValue('');
      expect(dataRowCount()).toBe(3);

      // Status filter
      await user.selectOptions(screen.getByLabelText('Status:'), 'Maintenance');
      expect(dataRowCount()).toBe(1);
      expect(screen.getAllByText('Great Dane Champion').length).toBeGreaterThan(
        0,
      );

      // Type filter combined with status → no results & empty state
      await user.selectOptions(screen.getByLabelText('Type:'), 'Van');
      expect(screen.getByText('No Vehicles Found')).toBeInTheDocument();

      await user.selectOptions(screen.getByLabelText('Status:'), 'All');
      expect(dataRowCount()).toBe(1);
      expect(screen.getAllByText('Chevrolet Express 2500').length).toBeGreaterThan(
        0,
      );

      await user.click(screen.getByRole('button', { name: 'Reset' }));
      expect(screen.getByLabelText('Type:')).toHaveValue('All');
      expect(screen.getByLabelText('Status:')).toHaveValue('All');
      expect(dataRowCount()).toBe(3);
    });

    it('shows an error state with Retry when the vehicles request fails', async () => {
      const user = userEvent.setup();
      server.use(
        http.get('*/api/vehicles', () =>
          HttpResponse.json({ message: 'Vehicles unavailable' }, { status: 500 }),
        ),
      );
      renderInventory();

      const alert = await screen.findByRole('alert');
      expect(alert).toHaveTextContent('Unable to load vehicles');
      expect(alert).toHaveTextContent('Vehicles unavailable');

      server.use(
        http.get('*/api/vehicles', () => HttpResponse.json([mockVehicleDetail])),
      );
      await user.click(within(alert).getByRole('button', { name: /Retry/ }));
      await waitForVehicles();
    });
  });

  describe('ContactsTab', () => {
    it('renders 3 KPI cards and filters by search, type and status then resets', async () => {
      const user = userEvent.setup();
      useMultiRecordHandlers();
      renderInventory();

      await user.click(screen.getByRole('tab', { name: /Contacts/ }));
      await screen.findByRole('table', { name: 'Directory contacts' });

      expect(
        screen.getByText('Total Contacts').parentElement,
      ).toHaveTextContent('6');
      expect(
        screen.getByText('Active Drivers').parentElement,
      ).toHaveTextContent('5');
      expect(
        screen.getByText('Expiring Licenses (30d)').parentElement,
      ).toHaveTextContent('1');

      expect(dataRowCount()).toBe(3);

      const search = screen.getByRole('textbox', { name: 'Search contacts' });
      await user.type(search, 'vnd-220');
      expect(dataRowCount()).toBe(1);
      expect(screen.getAllByText('Priya Shah').length).toBeGreaterThan(0);

      await user.click(screen.getByRole('button', { name: 'Reset' }));
      expect(dataRowCount()).toBe(3);

      await user.selectOptions(screen.getByLabelText('Type:'), 'FleetManager');
      expect(dataRowCount()).toBe(1);
      expect(screen.getAllByText('Morgan Lee').length).toBeGreaterThan(0);

      await user.selectOptions(screen.getByLabelText('Status:'), 'Active');
      expect(screen.getByText('No Contacts Found')).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: 'Reset' }));
      await user.selectOptions(screen.getByLabelText('Status:'), 'Inactive');
      expect(dataRowCount()).toBe(1);

      await user.click(screen.getByRole('button', { name: 'Reset' }));
      expect(dataRowCount()).toBe(3);
      // Mobile card markup
      expect(
        screen.getByRole('button', { name: 'Edit Priya Shah' }),
      ).toBeInTheDocument();
    });

    it('GAP-06: Edit Contact hydrates GET /api/contacts/{id} and PUT preserves vehicleAssignments', async () => {
      const user = userEvent.setup();
      let detailRequested = false;
      let putBody: Record<string, unknown> | null = null;

      server.use(
        http.get('*/api/contacts/:id', ({ params }) => {
          detailRequested = String(params.id) === MOCK_CONTACT_ID;
          return HttpResponse.json({
            ...mockContactSummary,
            id: String(params.id),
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
            emails: [],
            addresses: [
              {
                id: '88888888-8888-8888-8888-888888888888',
                label: 'Home',
                isPrimary: true,
                addressLine1: '200 Congress Ave',
                city: 'Austin',
                state: 'TX',
                postalCode: '78701',
                country: 'USA',
              },
            ],
            vehicleAssignments: [
              {
                id: '44444444-4444-4444-4444-444444444444',
                vehicleId: MOCK_VEHICLE_ID,
                vehicleUnitNumber: '201',
                contactId: MOCK_CONTACT_ID,
                contactFullName: 'Alex Rivera',
                associationRole: 'Driver',
                isPrimary: true,
              },
            ],
          });
        }),
        http.put('*/api/contacts/:id', async ({ request, params }) => {
          putBody = (await request.json()) as Record<string, unknown>;
          return HttpResponse.json({ ...mockContactSummary, id: params.id });
        }),
      );

      renderInventory();
      await user.click(screen.getByRole('tab', { name: /Contacts/ }));
      await screen.findByRole('table', { name: 'Directory contacts' });

      await user.click(screen.getByRole('button', { name: 'Edit Contact' }));

      const dialog = await screen.findByRole('dialog', {
        name: /Edit Contact \(Alex Rivera\)/i,
      });
      expect(detailRequested).toBe(true);

      const tabs = within(dialog).getAllByRole('tab');
      await user.click(tabs[4]);
      expect(within(dialog).getByText(/Unit 201/i)).toBeInTheDocument();

      await user.click(
        within(dialog).getByRole('button', { name: /Update Contact/i }),
      );

      await waitFor(() => {
        expect(putBody).not.toBeNull();
      });
      const assignments = (putBody as unknown as {
        vehicleAssignments: Array<{ vehicleId: string }>;
      }).vehicleAssignments;
      expect(assignments).toHaveLength(1);
      expect(assignments[0].vehicleId).toBe(MOCK_VEHICLE_ID);

      await waitFor(() => {
        expect(screen.queryByRole('dialog')).toBeNull();
      });
    });

    it('opens an empty ContactDialog for Add Contact', async () => {
      const user = userEvent.setup();
      renderInventory();
      await user.click(screen.getByRole('tab', { name: /Contacts/ }));
      await screen.findByRole('table', { name: 'Directory contacts' });

      await user.click(screen.getByRole('button', { name: /Add Contact/ }));
      expect(
        await screen.findByRole('dialog', { name: 'Add New Contact' }),
      ).toBeInTheDocument();
    });

    it('I-005: keeps ConfirmDialog open and shows the 409 Conflict message when deleting a sole contact', async () => {
      const user = userEvent.setup();
      const conflictMessage =
        'Cannot delete contact: they are the sole active contact on Unit 201.';
      let deleteCalls = 0;
      server.use(
        http.delete('*/api/contacts/:id', () => {
          deleteCalls += 1;
          return HttpResponse.json({ message: conflictMessage }, { status: 409 });
        }),
      );

      renderInventory();
      await user.click(screen.getByRole('tab', { name: /Contacts/ }));
      await screen.findByRole('table', { name: 'Directory contacts' });

      await user.click(screen.getByRole('button', { name: 'Delete Contact' }));

      const dialog = await screen.findByRole('dialog', {
        name: 'Delete Contact',
      });
      expect(within(dialog).queryByRole('alert')).toBeNull();
      expect(dialog).toHaveTextContent('Alex Rivera');

      await user.click(within(dialog).getByRole('button', { name: 'Delete' }));

      const alert = await within(dialog).findByRole('alert');
      expect(alert).toHaveTextContent(conflictMessage);
      expect(deleteCalls).toBe(1);
      expect(
        screen.getByRole('dialog', { name: 'Delete Contact' }),
      ).toBeInTheDocument();

      await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
      await waitFor(() => {
        expect(screen.queryByRole('dialog')).toBeNull();
      });
    });

    it('deletes a contact and closes ConfirmDialog on success', async () => {
      const user = userEvent.setup();
      let deletedId: string | null = null;
      server.use(
        http.delete('*/api/contacts/:id', ({ params }) => {
          deletedId = String(params.id);
          return HttpResponse.json({ success: true });
        }),
      );

      renderInventory();
      await user.click(screen.getByRole('tab', { name: /Contacts/ }));
      await screen.findByRole('table', { name: 'Directory contacts' });
      await user.click(screen.getByRole('button', { name: 'Delete Contact' }));

      const dialog = await screen.findByRole('dialog', {
        name: 'Delete Contact',
      });
      await user.click(within(dialog).getByRole('button', { name: 'Delete' }));

      await waitFor(() => {
        expect(deletedId).toBe(MOCK_CONTACT_ID);
        expect(screen.queryByRole('dialog')).toBeNull();
      });
    });
  });

  describe('Vehicle modals', () => {
    it('deletes a vehicle through ConfirmDialog (no window.confirm)', async () => {
      const user = userEvent.setup();
      let deletedId: string | null = null;
      server.use(
        http.delete('*/api/vehicles/:id', ({ params }) => {
          deletedId = String(params.id);
          return HttpResponse.json({ success: true });
        }),
      );

      renderInventory();
      await waitForVehicles();

      await user.click(screen.getByRole('button', { name: 'Delete Vehicle' }));
      const dialog = await screen.findByRole('dialog', {
        name: 'Delete Vehicle',
      });
      expect(dialog).toHaveTextContent('Unit 201');

      await user.click(within(dialog).getByRole('button', { name: 'Delete' }));

      await waitFor(() => {
        expect(deletedId).toBe(MOCK_VEHICLE_ID);
        expect(screen.queryByRole('dialog')).toBeNull();
      });
    });

    it('keeps the vehicle ConfirmDialog open and shows ApiError.message when delete fails', async () => {
      const user = userEvent.setup();
      server.use(
        http.delete('*/api/vehicles/:id', () =>
          HttpResponse.json({ message: 'Vehicle is in use.' }, { status: 409 }),
        ),
      );

      renderInventory();
      await waitForVehicles();

      await user.click(screen.getByRole('button', { name: 'Delete Vehicle' }));
      const dialog = await screen.findByRole('dialog', {
        name: 'Delete Vehicle',
      });
      await user.click(within(dialog).getByRole('button', { name: 'Delete' }));

      expect(await within(dialog).findByRole('alert')).toHaveTextContent(
        'Vehicle is in use.',
      );
    });

    it('opens ReassignModal with the selected vehicle', async () => {
      const user = userEvent.setup();
      renderInventory();
      await waitForVehicles();

      await user.click(screen.getByRole('button', { name: 'Reassign Driver' }));
      const dialog = await screen.findByRole('dialog', {
        name: /Reassign Vehicle \(Unit 201\)/,
      });

      await user.click(within(dialog).getByRole('button', { name: /Cancel/ }));
      await waitFor(() => {
        expect(screen.queryByRole('dialog')).toBeNull();
      });
    });

    it('opens VehicleDialog for create, and hydrates GET /api/vehicles/{id} for edit then saves via PUT', async () => {
      const user = userEvent.setup();
      let detailRequested = false;
      let putCalled = false;
      server.use(
        http.get('*/api/vehicles/:id', ({ params }) => {
          detailRequested = String(params.id) === MOCK_VEHICLE_ID;
          return HttpResponse.json({
            ...mockVehicleDetail,
            id: String(params.id),
          });
        }),
        http.put('*/api/vehicles/:id', ({ params }) => {
          putCalled = true;
          return HttpResponse.json({ id: String(params.id) });
        }),
      );

      renderInventory();
      await waitForVehicles();

      await user.click(screen.getByRole('button', { name: /Add Vehicle/ }));
      const createDialog = await screen.findByRole('dialog', {
        name: 'Add Vehicle',
      });
      await user.click(
        within(createDialog).getByRole('button', { name: /Cancel/ }),
      );
      await waitFor(() => {
        expect(screen.queryByRole('dialog')).toBeNull();
      });

      await user.click(screen.getByRole('button', { name: 'Edit Vehicle' }));
      const editDialog = await screen.findByRole('dialog', {
        name: /Edit Vehicle \(Unit 201\)/i,
      });
      expect(detailRequested).toBe(true);

      await user.click(
        within(editDialog).getByRole('button', { name: /Save Vehicle/i }),
      );
      await waitFor(() => {
        expect(putCalled).toBe(true);
        expect(screen.queryByRole('dialog')).toBeNull();
      });
    });

    it('surfaces ApiError.message inside VehicleDialog when the save request fails', async () => {
      const user = userEvent.setup();
      server.use(
        http.put('*/api/vehicles/:id', () =>
          HttpResponse.json(
            { message: 'Unit number already exists.' },
            { status: 400 },
          ),
        ),
      );

      renderInventory();
      await waitForVehicles();

      await user.click(screen.getByRole('button', { name: 'Edit Vehicle' }));
      const dialog = await screen.findByRole('dialog', {
        name: /Edit Vehicle \(Unit 201\)/i,
      });
      await user.click(
        within(dialog).getByRole('button', { name: /Save Vehicle/i }),
      );

      expect(await within(dialog).findByRole('alert')).toHaveTextContent(
        'Unit number already exists.',
      );
      expect(
        screen.getByRole('dialog', { name: /Edit Vehicle \(Unit 201\)/i }),
      ).toBeInTheDocument();
    });
  });

  describe('/inventory route (AppRoutes)', () => {
    it('shows AccessDenied when unauthenticated', () => {
      renderWithProviders(<AppRoutes />, { initialEntries: ['/inventory'] });

      expect(
        screen.getByRole('heading', { name: 'Access Denied' }),
      ).toBeInTheDocument();
      expect(
        screen.queryByRole('heading', { name: 'Inventory Management' }),
      ).toBeNull();
    });

    it('renders InventoryPage when authenticated', async () => {
      renderWithProviders(<AppRoutes />, {
        initialEntries: ['/inventory'],
        initialSession: AUTHENTICATED_SESSION,
      });

      expect(
        await screen.findByRole('heading', { name: 'Inventory Management' }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole('tablist', { name: 'Inventory sections' }),
      ).toBeInTheDocument();
      await waitForVehicles();
    });
  });
});
