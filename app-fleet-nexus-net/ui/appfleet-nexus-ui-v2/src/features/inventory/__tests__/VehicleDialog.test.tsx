import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { VehicleDialog } from '@/features/inventory/VehicleDialog';
import {
  MOCK_CONTACT_ID,
  mockContactDetail,
  mockContactSummary,
  mockVehicleDetail,
} from '@/test/mocks/handlers';
import { server } from '@/test/mocks/server';
import { renderWithProviders } from '@/test/testUtils';
import type { ContactDetailDto, ContactSummaryDto } from '@/types/contact.types';
import type { VehicleUpsertRequest } from '@/types/vehicle.types';

const SECOND_CONTACT_ID = '99999999-9999-9999-9999-999999999999';
const secondContact: ContactSummaryDto = {
  id: SECOND_CONTACT_ID,
  uniqueId: 'DRV-002',
  fullName: 'Jordan Blake',
  contactType: 'Driver',
  status: 'Active',
  primaryPhone: '512-555-0102',
  primaryEmail: 'jordan.blake@demo.com',
  primaryAddress: '300 Lamar Blvd, Austin, TX, 78701',
  assignedVehicleCount: 0,
};

describe('VehicleDialog (I-002 & INV-006)', () => {
  it('blocks saving when 0 contacts are assigned (Invariant I-002)', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();

    renderWithProviders(
      <VehicleDialog
        isOpen
        availableContacts={[mockContactSummary]}
        onSave={onSave}
        onCancel={vi.fn()}
      />,
    );

    const dialog = screen.getByRole('dialog', { name: 'Add Vehicle' });
    await user.type(within(dialog).getByLabelText(/Unit Number/i), 'TR-900');
    await user.click(within(dialog).getByRole('button', { name: /Save Vehicle/i }));

    expect(onSave).not.toHaveBeenCalled();
    expect(within(dialog).getByRole('alert')).toHaveTextContent(
      /At least one contact must be assigned/i,
    );
  });

  it('normalizes full US state names ("Texas" -> "TX") and validates incomplete garage address', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn<(req: VehicleUpsertRequest) => void>();

    renderWithProviders(
      <VehicleDialog
        isOpen
        availableContacts={[mockContactSummary]}
        onSave={onSave}
        onCancel={vi.fn()}
      />,
    );

    const dialog = screen.getByRole('dialog', { name: 'Add Vehicle' });
    await user.type(within(dialog).getByLabelText(/Unit Number/i), 'TR-450');
    await user.selectOptions(within(dialog).getByLabelText(/^Type$/i), 'Truck');
    await user.type(within(dialog).getByLabelText(/Make/i), 'Freightliner');
    await user.type(within(dialog).getByLabelText(/Model/i), 'Cascadia');
    await user.type(within(dialog).getByLabelText(/Year/i), '2024');
    await user.type(within(dialog).getByLabelText(/License Plate/i), 'TX-888');
    await user.type(within(dialog).getByLabelText(/License State/i), 'Texas');

    // Assign a contact (satisfies I-002)
    await user.selectOptions(
      within(dialog).getByLabelText(/Select Contact/i),
      MOCK_CONTACT_ID,
    );
    await user.click(within(dialog).getByRole('button', { name: /^Assign$/i }));

    // Incomplete garage address: fill street only -> must block save
    await user.type(
      within(dialog).getByLabelText(/Garage Street Address/i),
      '500 Depot Rd',
    );
    await user.click(within(dialog).getByRole('button', { name: /Save Vehicle/i }));

    expect(onSave).not.toHaveBeenCalled();
    expect(within(dialog).getByRole('alert')).toHaveTextContent(
      /City is required for the garage address/i,
    );

    // Complete remaining garage fields with full state name "Texas"
    await user.type(within(dialog).getByLabelText(/Garage City/i), 'Austin');
    await user.type(within(dialog).getByLabelText(/Garage State/i), 'Texas');
    await user.type(within(dialog).getByLabelText(/Postal Code/i), '78701');

    await user.click(within(dialog).getByRole('button', { name: /Save Vehicle/i }));

    await waitFor(() => {
      expect(onSave).toHaveBeenCalledTimes(1);
    });

    const submitted = onSave.mock.calls[0][0];
    expect(submitted.unitNumber).toBe('TR-450');
    expect(submitted.year).toBe(2024);
    expect(submitted.licenseState).toBe('TX');
    expect(submitted.assignedContacts).toHaveLength(1);
    expect(submitted.assignedContacts[0].isPrimary).toBe(true);
    expect(submitted.contactAddresses).toHaveLength(1);
    expect(submitted.contactAddresses[0].state).toBe('TX');
    expect(submitted.contactAddresses[0].label).toBe('Garage');
  });

  it('hydrates edit mode and auto-promotes next contact to primary when primary is removed', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn<(req: VehicleUpsertRequest) => void>();

    renderWithProviders(
      <VehicleDialog
        isOpen
        vehicle={mockVehicleDetail}
        availableContacts={[mockContactSummary, secondContact]}
        onSave={onSave}
        onCancel={vi.fn()}
      />,
    );

    const dialog = screen.getByRole('dialog', {
      name: /Edit Vehicle \(Unit 201\)/i,
    });
    expect(within(dialog).getByLabelText(/Unit Number/i)).toHaveValue('201');
    expect(within(dialog).getByLabelText(/Garage Street Address/i)).toHaveValue(
      '100 Main St',
    );

    // Add second contact, then remove primary (Alex Rivera) -> Jordan Blake becomes primary
    await user.selectOptions(
      within(dialog).getByLabelText(/Select Contact/i),
      SECOND_CONTACT_ID,
    );
    await user.click(within(dialog).getByRole('button', { name: /^Assign$/i }));

    await user.click(
      within(dialog).getByRole('button', { name: /Remove Alex Rivera/i }),
    );
    await user.click(within(dialog).getByRole('button', { name: /Save Vehicle/i }));

    await waitFor(() => {
      expect(onSave).toHaveBeenCalledTimes(1);
    });

    const submitted = onSave.mock.calls[0][0];
    expect(submitted.assignedContacts).toHaveLength(1);
    expect(submitted.assignedContacts[0].contactId).toBe(SECOND_CONTACT_ID);
    expect(submitted.assignedContacts[0].isPrimary).toBe(true);
  });

  it('enforces INV-006: opens inline ContactDialog preserving vehicle draft on cancel & save, and suppresses nested trigger when isInlineMode=true', async () => {
    const user = userEvent.setup();
    const onContactCreated = vi.fn();

    const createdContactId = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
    const createdContact: ContactDetailDto = {
      ...mockContactDetail,
      id: createdContactId,
      firstName: 'Morgan',
      lastName: 'Ellis',
      fullName: 'Morgan Ellis',
      contactType: 'Driver',
      status: 'Active',
    };

    server.use(
      http.post('*/api/contacts', () =>
        HttpResponse.json(createdContact, { status: 201 }),
      ),
    );

    renderWithProviders(
      <VehicleDialog
        isOpen
        availableContacts={[mockContactSummary]}
        onSave={vi.fn()}
        onCancel={vi.fn()}
        onContactCreated={onContactCreated}
      />,
    );

    const vehicleDialog = screen.getByRole('dialog', { name: 'Add Vehicle' });
    await user.type(within(vehicleDialog).getByLabelText(/Unit Number/i), 'TR-777');
    await user.type(within(vehicleDialog).getByLabelText(/Make/i), 'Kenworth');

    // Open inline ContactDialog and cancel -> draft preserved
    const addContactTrigger = within(vehicleDialog).getByRole('button', {
      name: /\+ Add New Driver \/ Contact/i,
    });
    await user.click(addContactTrigger);

    let contactDialog = screen.getByRole('dialog', { name: 'Add New Contact' });
    expect(contactDialog.closest('.modal-dialog-level-2')).not.toBeNull();
    await user.click(within(contactDialog).getByRole('button', { name: /^Cancel$/i }));

    expect(
      screen.queryByRole('dialog', { name: 'Add New Contact' }),
    ).not.toBeInTheDocument();
    expect(within(vehicleDialog).getByLabelText(/Unit Number/i)).toHaveValue(
      'TR-777',
    );
    expect(within(vehicleDialog).getByLabelText(/Make/i)).toHaveValue('Kenworth');

    // Reopen inline ContactDialog, complete 5 steps, verify Step 5 has NO "+ Add New Vehicle" (INV-006)
    await user.click(addContactTrigger);
    contactDialog = screen.getByRole('dialog', { name: 'Add New Contact' });

    await user.type(within(contactDialog).getByLabelText(/First Name/i), 'Morgan');
    await user.type(within(contactDialog).getByLabelText(/Last Name/i), 'Ellis');
    await user.click(within(contactDialog).getByRole('button', { name: /Next/i }));

    await user.type(
      within(contactDialog).getByLabelText(/Phone Number/i),
      '512-555-0188',
    );
    await user.click(within(contactDialog).getByRole('button', { name: /Next/i }));

    await user.type(
      within(contactDialog).getByLabelText(/Street Address Line 1/i),
      '400 Speedway',
    );
    await user.type(within(contactDialog).getByLabelText(/^City/i), 'Austin');
    await user.type(
      within(contactDialog).getByLabelText(/State \/ Prov/i),
      'TX',
    );
    await user.type(
      within(contactDialog).getByLabelText(/Postal Code/i),
      '78705',
    );
    await user.click(within(contactDialog).getByRole('button', { name: /Next/i }));

    // Step 4 -> Step 5
    await user.click(within(contactDialog).getByRole('button', { name: /Next/i }));

    // INV-006: inline ContactDialog must NOT render "+ Add New Vehicle"
    expect(
      within(contactDialog).queryByRole('button', {
        name: /\+ Add New Vehicle/i,
      }),
    ).not.toBeInTheDocument();

    await user.click(
      within(contactDialog).getByRole('button', { name: /Save Contact/i }),
    );

    await waitFor(() => {
      expect(
        screen.queryByRole('dialog', { name: 'Add New Contact' }),
      ).not.toBeInTheDocument();
    });

    expect(onContactCreated).toHaveBeenCalledWith(
      expect.objectContaining({ id: createdContactId, fullName: 'Morgan Ellis' }),
    );
    // Vehicle draft preserved AND Morgan Ellis auto-assigned
    expect(within(vehicleDialog).getByLabelText(/Unit Number/i)).toHaveValue(
      'TR-777',
    );
    expect(within(vehicleDialog).getByLabelText(/Make/i)).toHaveValue('Kenworth');
    expect(within(vehicleDialog).getByText('Morgan Ellis')).toBeInTheDocument();
  });

  it('hides "+ Add New Driver / Contact" when isInlineMode=true (INV-006 recursion guard)', () => {
    renderWithProviders(
      <VehicleDialog
        isOpen
        isInlineMode
        zIndexLevel={2}
        availableContacts={[mockContactSummary]}
        onSave={vi.fn()}
        onCancel={vi.fn()}
      />,
    );

    const dialog = screen.getByRole('dialog', { name: 'Add Vehicle' });
    expect(
      within(dialog).queryByRole('button', {
        name: /\+ Add New Driver \/ Contact/i,
      }),
    ).not.toBeInTheDocument();
  });
});
