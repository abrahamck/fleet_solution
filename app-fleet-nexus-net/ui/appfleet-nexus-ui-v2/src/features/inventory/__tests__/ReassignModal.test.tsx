import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { ReassignModal } from '@/features/inventory/ReassignModal';
import {
  mockContactDetail,
  mockContactSummary,
  mockVehicleAssignments,
  mockVehicleDetail,
} from '@/test/mocks/handlers';
import { server } from '@/test/mocks/server';
import { renderWithProviders } from '@/test/testUtils';
import type { ContactDetailDto, ContactSummaryDto } from '@/types/contact.types';
import type { ReassignVehicleRequest } from '@/types/vehicle.types';

function formatIsoOffsetDays(daysOffset: number): string {
  const now = new Date();
  const target = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + daysOffset),
  );
  const year = target.getUTCFullYear();
  const month = String(target.getUTCMonth() + 1).padStart(2, '0');
  const day = String(target.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

const CONTACT_EXPIRED_ID = '10000000-0000-0000-0000-000000000001';
const CONTACT_SOON_ID = '10000000-0000-0000-0000-000000000002';
const CONTACT_VALID_ID = '10000000-0000-0000-0000-000000000003';
const CONTACT_NONE_ID = '10000000-0000-0000-0000-000000000004';

const expiredDate = formatIsoOffsetDays(-10);
const expiringSoonDate = formatIsoOffsetDays(15);
const validDate = formatIsoOffsetDays(180);

const testContacts: ContactSummaryDto[] = [
  {
    ...mockContactSummary,
    id: CONTACT_EXPIRED_ID,
    fullName: 'Casey Expired',
  },
  {
    ...mockContactSummary,
    id: CONTACT_SOON_ID,
    fullName: 'Taylor Soon',
  },
  {
    ...mockContactSummary,
    id: CONTACT_VALID_ID,
    fullName: 'Jordan Valid',
  },
  {
    ...mockContactSummary,
    id: CONTACT_NONE_ID,
    fullName: 'Pat NoLicense',
    contactType: 'FleetManager',
  },
];

const detailById: Record<string, ContactDetailDto> = {
  [CONTACT_EXPIRED_ID]: {
    ...mockContactDetail,
    id: CONTACT_EXPIRED_ID,
    fullName: 'Casey Expired',
    licenseNumber: 'TX-EXP-001',
    licenseState: 'TX',
    licenseExpirationDate: expiredDate,
  },
  [CONTACT_SOON_ID]: {
    ...mockContactDetail,
    id: CONTACT_SOON_ID,
    fullName: 'Taylor Soon',
    licenseNumber: 'TX-SOON-002',
    licenseState: 'TX',
    licenseExpirationDate: expiringSoonDate,
  },
  [CONTACT_VALID_ID]: {
    ...mockContactDetail,
    id: CONTACT_VALID_ID,
    fullName: 'Jordan Valid',
    licenseNumber: 'TX-VAL-003',
    licenseState: 'TX',
    licenseExpirationDate: validDate,
  },
  [CONTACT_NONE_ID]: {
    ...mockContactDetail,
    id: CONTACT_NONE_ID,
    fullName: 'Pat NoLicense',
    contactType: 'FleetManager',
    licenseNumber: null,
    licenseState: null,
    licenseExpirationDate: null,
  },
};

describe('ReassignModal (INV-009)', () => {
  it('renders all 4 INV-009 CDL compliance badge states upon contact selection', async () => {
    const user = userEvent.setup();

    server.use(
      http.get('*/api/contacts/:id', ({ params }) => {
        const detail = detailById[String(params.id)];
        if (!detail) {
          return HttpResponse.json({ message: 'Not found' }, { status: 404 });
        }
        return HttpResponse.json(detail);
      }),
    );

    renderWithProviders(
      <ReassignModal
        isOpen
        vehicle={mockVehicleDetail}
        availableContacts={testContacts}
        onSaved={vi.fn()}
        onCancel={vi.fn()}
      />,
    );

    const dialog = screen.getByRole('dialog', {
      name: /Reassign Vehicle \(Unit 201\)/i,
    });
    const select = within(dialog).getByLabelText(/Select Contact/i);

    // 1. Expired CDL (< today)
    await user.selectOptions(select, CONTACT_EXPIRED_ID);
    await waitFor(() => {
      expect(
        within(dialog).getByText(`CDL Expired (${expiredDate})`),
      ).toBeInTheDocument();
    });

    // 2. Expiring Soon CDL (today <= exp <= today + 30d)
    await user.selectOptions(select, CONTACT_SOON_ID);
    await waitFor(() => {
      expect(
        within(dialog).getByText(`CDL Expires Soon (${expiringSoonDate})`),
      ).toBeInTheDocument();
    });

    // 3. Valid CDL (> today + 30d)
    await user.selectOptions(select, CONTACT_VALID_ID);
    await waitFor(() => {
      expect(within(dialog).getByText('CDL Valid')).toBeInTheDocument();
    });

    // 4. No License On File (null)
    await user.selectOptions(select, CONTACT_NONE_ID);
    await waitFor(() => {
      expect(
        within(dialog).getByText('No License On File'),
      ).toBeInTheDocument();
    });
  });

  it('posts ReplacePrimary and AddSecondary payloads to /api/vehicles/{id}/reassign and handles server errors', async () => {
    const user = userEvent.setup();
    const capturedRequests: ReassignVehicleRequest[] = [];
    const onSaved = vi.fn();

    server.use(
      http.get('*/api/contacts/:id', ({ params }) =>
        HttpResponse.json(detailById[String(params.id)] ?? mockContactDetail),
      ),
      http.post('*/api/vehicles/:id/reassign', async ({ request }) => {
        const body = (await request.json()) as ReassignVehicleRequest;
        capturedRequests.push(body);
        return HttpResponse.json(mockVehicleAssignments);
      }),
    );

    const { rerender } = renderWithProviders(
      <ReassignModal
        isOpen
        vehicle={mockVehicleDetail}
        availableContacts={testContacts}
        onSaved={onSaved}
        onCancel={vi.fn()}
      />,
    );

    const dialog = screen.getByRole('dialog', {
      name: /Reassign Vehicle \(Unit 201\)/i,
    });

    // Submit ReplacePrimary (default mode)
    await user.selectOptions(
      within(dialog).getByLabelText(/Select Contact/i),
      CONTACT_VALID_ID,
    );
    await user.click(
      within(dialog).getByRole('button', { name: /Confirm Reassignment/i }),
    );

    await waitFor(() => {
      expect(onSaved).toHaveBeenCalledTimes(1);
    });
    expect(capturedRequests[0]).toEqual({
      newContactId: CONTACT_VALID_ID,
      associationRole: 'Driver',
      reassignMode: 'ReplacePrimary',
    });

    // Reopen and submit AddSecondary with ResponsibleContact role
    rerender(
      <ReassignModal
        isOpen={false}
        vehicle={mockVehicleDetail}
        availableContacts={testContacts}
        onSaved={onSaved}
        onCancel={vi.fn()}
      />,
    );
    rerender(
      <ReassignModal
        isOpen
        vehicle={mockVehicleDetail}
        availableContacts={testContacts}
        onSaved={onSaved}
        onCancel={vi.fn()}
      />,
    );

    const reopenedDialog = screen.getByRole('dialog', {
      name: /Reassign Vehicle \(Unit 201\)/i,
    });
    await user.click(
      within(reopenedDialog).getByRole('radio', {
        name: /Add Secondary \/ Co-Driver/i,
      }),
    );
    await user.selectOptions(
      within(reopenedDialog).getByLabelText(/Select Contact/i),
      CONTACT_NONE_ID,
    );
    await user.selectOptions(
      within(reopenedDialog).getByLabelText(/^Role$/i),
      'ResponsibleContact',
    );
    await user.click(
      within(reopenedDialog).getByRole('button', {
        name: /Confirm Reassignment/i,
      }),
    );

    await waitFor(() => {
      expect(onSaved).toHaveBeenCalledTimes(2);
    });
    expect(capturedRequests[1]).toEqual({
      newContactId: CONTACT_NONE_ID,
      associationRole: 'ResponsibleContact',
      reassignMode: 'AddSecondary',
    });

    // Surface server error in role="alert" banner
    server.use(
      http.post('*/api/vehicles/:id/reassign', () =>
        HttpResponse.json(
          { message: 'Contact is inactive and cannot be assigned.' },
          { status: 400 },
        ),
      ),
    );

    await user.click(
      within(reopenedDialog).getByRole('button', {
        name: /Confirm Reassignment/i,
      }),
    );

    await waitFor(() => {
      expect(within(reopenedDialog).getByRole('alert')).toHaveTextContent(
        'Contact is inactive and cannot be assigned.',
      );
    });
  });
});
