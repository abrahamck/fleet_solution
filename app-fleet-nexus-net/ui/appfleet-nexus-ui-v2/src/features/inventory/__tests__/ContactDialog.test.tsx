import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { ContactDialog } from '@/features/inventory/contact-dialog/ContactDialog';
import {
  MOCK_CONTACT_ID,
  mockContactDetail,
  mockContactSummary,
  mockVehicleDetail,
} from '@/test/mocks/handlers';
import { server } from '@/test/mocks/server';
import { renderWithProviders } from '@/test/testUtils';
import type { ContactUpsertRequest } from '@/types/contact.types';

describe('ContactDialog (M4-001, I-001, GAP-06, INV-006)', () => {
  it('supports 5-step APG role="tab" navigation and enforces I-001 phone/address minimum & validation guards', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn<(req: ContactUpsertRequest) => void>();

    renderWithProviders(
      <ContactDialog
        isOpen
        availableVehicles={[mockVehicleDetail]}
        availableContacts={[mockContactSummary]}
        onSave={onSave}
        onCancel={vi.fn()}
      />,
    );

    const dialog = screen.getByRole('dialog', { name: 'Add New Contact' });
    const tabs = within(dialog).getAllByRole('tab');
    expect(tabs).toHaveLength(5);
    expect(tabs[0]).toHaveAttribute('aria-selected', 'true');

    // Step 1: clicking future tab validates current step first (missing First/Last Name)
    await user.click(tabs[1]);
    expect(within(dialog).getByRole('alert')).toHaveTextContent(
      /First Name is required/i,
    );
    expect(tabs[0]).toHaveAttribute('aria-selected', 'true');

    await user.type(within(dialog).getByLabelText(/First Name/i), 'Dana');
    await user.type(within(dialog).getByLabelText(/Last Name/i), 'Vance');
    await user.click(within(dialog).getByRole('button', { name: /Next/i }));

    // Step 2: I-001 blocks empty phone & hides delete button when only 1 phone exists
    expect(tabs[1]).toHaveAttribute('aria-selected', 'true');
    expect(
      within(dialog).queryByRole('button', { name: /Delete Phone/i }),
    ).not.toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: /Next/i }));
    expect(within(dialog).getByRole('alert')).toHaveTextContent(
      /At least one phone number is required/i,
    );

    // Add a second phone -> delete buttons appear -> remove first -> second becomes primary
    await user.type(
      within(dialog).getByLabelText(/Phone Number/i),
      '512-555-0100',
    );
    await user.click(within(dialog).getByRole('button', { name: /Add Phone/i }));
    const phoneInputs = within(dialog).getAllByLabelText(/Phone Number/i);
    expect(phoneInputs).toHaveLength(2);
    await user.type(phoneInputs[1], '512-555-0200');
    await user.click(
      within(dialog).getByRole('button', { name: /Delete Phone #1/i }),
    );
    expect(within(dialog).getAllByLabelText(/Phone Number/i)).toHaveLength(1);
    expect(within(dialog).getByText('Primary Number')).toBeInTheDocument();

    // Clicking earlier tab navigates immediately back to Step 1 preserving draft
    await user.click(tabs[0]);
    expect(tabs[0]).toHaveAttribute('aria-selected', 'true');
    expect(within(dialog).getByLabelText(/First Name/i)).toHaveValue('Dana');
    await user.click(tabs[1]);
    expect(tabs[1]).toHaveAttribute('aria-selected', 'true');

    // Advance to Step 3: Addresses & optional Emails (I-001)
    await user.click(within(dialog).getByRole('button', { name: /Next/i }));
    expect(tabs[2]).toHaveAttribute('aria-selected', 'true');
    expect(
      within(dialog).queryByRole('button', { name: /Delete Address/i }),
    ).not.toBeInTheDocument();

    // Empty address blocked
    await user.click(within(dialog).getByRole('button', { name: /Next/i }));
    expect(within(dialog).getByRole('alert')).toHaveTextContent(
      /At least one postal address is required/i,
    );

    // Invalid state code blocked
    await user.type(
      within(dialog).getByLabelText(/Street Address Line 1/i),
      '700 Congress Ave',
    );
    await user.type(within(dialog).getByLabelText(/^City/i), 'Austin');
    await user.type(
      within(dialog).getByLabelText(/State \/ Prov/i),
      'INVALID',
    );
    await user.type(within(dialog).getByLabelText(/Postal Code/i), '78701');
    await user.click(within(dialog).getByRole('button', { name: /Next/i }));
    expect(within(dialog).getByRole('alert')).toHaveTextContent(
      /2-letter abbreviation/i,
    );

    // Fix state using full state name ("Texas" -> "TX") and add a blank optional email row
    const stateInput = within(dialog).getByLabelText(/State \/ Prov/i);
    await user.clear(stateInput);
    await user.type(stateInput, 'Texas');
    await user.click(within(dialog).getByRole('button', { name: /Add Email/i }));
    await user.click(within(dialog).getByRole('button', { name: /Next/i }));

    // Step 4 -> Step 5 -> Save
    expect(tabs[3]).toHaveAttribute('aria-selected', 'true');
    await user.click(within(dialog).getByRole('button', { name: /Next/i }));
    expect(tabs[4]).toHaveAttribute('aria-selected', 'true');

    await user.click(
      within(dialog).getByRole('button', { name: /Save Contact/i }),
    );

    await waitFor(() => {
      expect(onSave).toHaveBeenCalledTimes(1);
    });

    const payload = onSave.mock.calls[0][0];
    expect(payload.firstName).toBe('Dana');
    expect(payload.lastName).toBe('Vance');
    expect(payload.phones).toHaveLength(1);
    expect(payload.phones[0].phoneNumber).toBe('512-555-0200');
    expect(payload.phones[0].isPrimary).toBe(true);
    expect(payload.addresses[0].state).toBe('TX');
    // Blank email row filtered out
    expect(payload.emails).toHaveLength(0);
  });

  it('preserves existing vehicleAssignments on Edit (GAP-06)', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn<(req: ContactUpsertRequest) => void>();

    renderWithProviders(
      <ContactDialog
        isOpen
        contact={mockContactDetail}
        availableVehicles={[mockVehicleDetail]}
        availableContacts={[mockContactSummary]}
        onSave={onSave}
        onCancel={vi.fn()}
      />,
    );

    const dialog = screen.getByRole('dialog', {
      name: /Edit Contact \(Alex Rivera\)/i,
    });
    const tabs = within(dialog).getAllByRole('tab');

    // Jump straight to Step 5 (Step 1 is valid)
    await user.click(tabs[4]);
    expect(within(dialog).getByText(/Unit 201/i)).toBeInTheDocument();

    await user.click(
      within(dialog).getByRole('button', { name: /Update Contact/i }),
    );

    await waitFor(() => {
      expect(onSave).toHaveBeenCalledTimes(1);
    });

    const payload = onSave.mock.calls[0][0];
    expect(payload.vehicleAssignments).toHaveLength(1);
    expect(payload.vehicleAssignments[0].vehicleId).toBe(mockVehicleDetail.id);
    expect(payload.vehicleAssignments[0].vehicleUnitNumber).toBe('201');
  });

  it('supports INV-006 Step 5 inline VehicleDialog at depth 1 and suppresses it when isInlineMode=true', async () => {
    const user = userEvent.setup();
    const onVehicleCreated = vi.fn();
    const createdVehicleId = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';

    server.use(
      http.post('*/api/vehicles', () =>
        HttpResponse.json({ id: createdVehicleId }, { status: 201 }),
      ),
    );

    const { rerender } = renderWithProviders(
      <ContactDialog
        isOpen
        contact={mockContactDetail}
        availableVehicles={[mockVehicleDetail]}
        availableContacts={[mockContactSummary]}
        onSave={vi.fn()}
        onCancel={vi.fn()}
        onVehicleCreated={onVehicleCreated}
      />,
    );

    const contactDialog = screen.getByRole('dialog', {
      name: /Edit Contact \(Alex Rivera\)/i,
    });
    const tabs = within(contactDialog).getAllByRole('tab');

    // Jump to Step 5 and add notes to confirm draft preservation
    await user.click(tabs[4]);
    await user.type(
      within(contactDialog).getByLabelText(/Operational Notes/i),
      ' Night shift preferred.',
    );

    await user.click(
      within(contactDialog).getByRole('button', {
        name: /\+ Add New Vehicle/i,
      }),
    );

    const vehicleDialog = screen.getByRole('dialog', { name: 'Add Vehicle' });
    expect(vehicleDialog.closest('.modal-dialog-level-2')).not.toBeNull();

    // INV-006: inline VehicleDialog must NOT show "+ Add New Driver / Contact"
    expect(
      within(vehicleDialog).queryByRole('button', {
        name: /\+ Add New Driver \/ Contact/i,
      }),
    ).not.toBeInTheDocument();

    // Fill inline vehicle and save
    await user.type(within(vehicleDialog).getByLabelText(/Unit Number/i), 'TR-808');
    await user.selectOptions(
      within(vehicleDialog).getByLabelText(/Select Contact/i),
      MOCK_CONTACT_ID,
    );
    await user.click(
      within(vehicleDialog).getByRole('button', { name: /^Assign$/i }),
    );
    await user.click(
      within(vehicleDialog).getByRole('button', { name: /Save Vehicle/i }),
    );

    await waitFor(() => {
      expect(
        screen.queryByRole('dialog', { name: 'Add Vehicle' }),
      ).not.toBeInTheDocument();
    });

    expect(onVehicleCreated).toHaveBeenCalledWith(
      expect.objectContaining({ id: createdVehicleId, unitNumber: 'TR-808' }),
    );
    expect(within(contactDialog).getByText(/Unit TR-808/i)).toBeInTheDocument();
    expect(
      within(contactDialog).getByLabelText(/Operational Notes/i),
    ).toHaveValue('Primary Austin route driver. Night shift preferred.');

    // Verify isInlineMode=true hides "+ Add New Vehicle" on Step 5
    rerender(
      <ContactDialog
        isOpen
        isInlineMode
        zIndexLevel={2}
        contact={mockContactDetail}
        onSave={vi.fn()}
        onCancel={vi.fn()}
      />,
    );

    const inlineContactDialog = screen.getByRole('dialog', {
      name: /Edit Contact \(Alex Rivera\)/i,
    });
    await user.click(within(inlineContactDialog).getAllByRole('tab')[4]);
    expect(
      within(inlineContactDialog).queryByRole('button', {
        name: /\+ Add New Vehicle/i,
      }),
    ).not.toBeInTheDocument();
  });
});
