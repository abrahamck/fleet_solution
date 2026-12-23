import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { Link, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { BaseDialog } from '@/components/BaseDialog';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { NotFoundPage } from '@/components/NotFoundPage';
import { RouteFocusManager } from '@/components/RouteFocusManager';
import { renderWithProviders } from '@/test/testUtils';

function SingleDialogHarness({
  isSubmitting = false,
}: {
  isSubmitting?: boolean;
}) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div>
      <button type="button" onClick={() => setIsOpen(true)}>
        Open Dialog
      </button>
      <BaseDialog
        isOpen={isOpen}
        title="Vehicle Details"
        subtitle="Configure vehicle information"
        iconClass="bi bi-truck"
        isSubmitting={isSubmitting}
        onClose={() => setIsOpen(false)}
        footer={
          <>
            <button type="button" onClick={() => setIsOpen(false)}>
              Cancel
            </button>
            <button type="button">Save Vehicle</button>
          </>
        }
      >
        <label htmlFor="unit-input">Unit Number</label>
        <input id="unit-input" type="text" />
      </BaseDialog>
    </div>
  );
}

function StackedDialogHarness() {
  const [parentOpen, setParentOpen] = useState(true);
  const [childOpen, setChildOpen] = useState(false);

  return (
    <div>
      <button type="button" onClick={() => setParentOpen(true)}>
        Reopen Parent
      </button>
      <BaseDialog
        isOpen={parentOpen}
        title="Parent Vehicle Dialog"
        zIndexLevel={1}
        onClose={() => setParentOpen(false)}
        footer={
          <button type="button" onClick={() => setParentOpen(false)}>
            Close Parent
          </button>
        }
      >
        <button type="button" onClick={() => setChildOpen(true)}>
          Add Inline Contact
        </button>

        <BaseDialog
          isOpen={childOpen}
          title="Inline Contact Dialog"
          zIndexLevel={2}
          size="md"
          onClose={() => setChildOpen(false)}
          footer={
            <button type="button" onClick={() => setChildOpen(false)}>
              Close Child
            </button>
          }
        >
          <input aria-label="Contact Name" type="text" />
        </BaseDialog>
      </BaseDialog>
    </div>
  );
}

describe('BaseDialog (M4-002 + INV-006)', () => {
  it('sets APG dialog semantics, traps Tab/Shift+Tab focus, and restores focus on close', async () => {
    const user = userEvent.setup();
    render(<SingleDialogHarness />);

    const trigger = screen.getByRole('button', { name: 'Open Dialog' });
    trigger.focus();
    await user.click(trigger);

    const dialog = screen.getByRole('dialog', { name: 'Vehicle Details' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(document.body).toHaveClass('modal-open');

    const closeBtn = within(dialog).getByRole('button', { name: 'Close' });
    const unitInput = within(dialog).getByLabelText('Unit Number');
    const cancelBtn = within(dialog).getByRole('button', { name: 'Cancel' });
    const saveBtn = within(dialog).getByRole('button', { name: 'Save Vehicle' });

    expect(document.activeElement).toBe(closeBtn);

    // Shift+Tab from first focusable wraps to last focusable
    await user.tab({ shift: true });
    expect(document.activeElement).toBe(saveBtn);

    // Tab from last focusable wraps back to first focusable
    await user.tab();
    expect(document.activeElement).toBe(closeBtn);

    // Forward tabbing walks inside dialog
    await user.tab();
    expect(document.activeElement).toBe(unitInput);
    await user.tab();
    expect(document.activeElement).toBe(cancelBtn);

    // Escape closes when idle and restores focus to trigger
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(document.body).not.toHaveClass('modal-open');
    expect(document.activeElement).toBe(trigger);
  });

  it('blocks Escape and disables Close button while isSubmitting is true', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    render(
      <BaseDialog
        isOpen
        title="Saving Vehicle"
        isSubmitting
        onClose={onClose}
        footer={<button type="button">Done</button>}
      >
        <p>Please wait...</p>
      </BaseDialog>,
    );

    const closeBtn = screen.getByRole('button', { name: 'Close' });
    expect(closeBtn).toBeDisabled();

    await user.keyboard('{Escape}');
    expect(onClose).not.toHaveBeenCalled();
  });

  it('traps focus and handles Escape in zIndexLevel={2} child dialog without closing parent', async () => {
    const user = userEvent.setup();
    render(<StackedDialogHarness />);

    const parentDialog = screen.getByRole('dialog', {
      name: 'Parent Vehicle Dialog',
    });
    const openChildBtn = within(parentDialog).getByRole('button', {
      name: 'Add Inline Contact',
    });

    await user.click(openChildBtn);

    const childDialog = screen.getByRole('dialog', {
      name: 'Inline Contact Dialog',
    });
    expect(childDialog.closest('.modal-dialog-level-2')).not.toBeNull();

    const childClose = within(childDialog).getByRole('button', {
      name: 'Close',
    });
    const childInput = within(childDialog).getByLabelText('Contact Name');
    const childFooterClose = within(childDialog).getByRole('button', {
      name: 'Close Child',
    });

    expect(document.activeElement).toBe(childClose);
    await user.tab();
    expect(document.activeElement).toBe(childInput);
    await user.tab();
    expect(document.activeElement).toBe(childFooterClose);
    // Wraps strictly within child dialog
    await user.tab();
    expect(document.activeElement).toBe(childClose);

    // Escape closes ONLY the child dialog, leaving parent open and modal-open active
    await user.keyboard('{Escape}');
    expect(
      screen.queryByRole('dialog', { name: 'Inline Contact Dialog' }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('dialog', { name: 'Parent Vehicle Dialog' }),
    ).toBeInTheDocument();
    expect(document.body).toHaveClass('modal-open');
    expect(document.activeElement).toBe(openChildBtn);

    // Subsequent Escape closes the now-topmost parent dialog
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(document.body).not.toHaveClass('modal-open');
  });
});

describe('ConfirmDialog (I-005 / GAP-08)', () => {
  it('renders 409 Conflict role="alert" error message and disables buttons while isSubmitting', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    const onCancel = vi.fn();

    const { rerender } = render(
      <ConfirmDialog
        isOpen
        title="Delete Contact"
        message="Are you sure you want to delete Alex Rivera?"
        confirmLabel="Delete"
        cancelLabel="Cancel"
        variant="danger"
        errorMessage="Cannot delete contact because they are the sole assigned contact on Unit 201."
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    );

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent(
      'Cannot delete contact because they are the sole assigned contact on Unit 201.',
    );

    await user.click(screen.getByRole('button', { name: 'Delete' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);

    rerender(
      <ConfirmDialog
        isOpen
        title="Delete Contact"
        message="Are you sure you want to delete Alex Rivera?"
        confirmLabel="Delete"
        cancelLabel="Cancel"
        variant="danger"
        isSubmitting
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    );

    expect(screen.getByRole('button', { name: 'Delete' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Close' })).toBeDisabled();
  });
});

describe('RouteFocusManager & NotFoundPage (GAP-07)', () => {
  it('updates document.title and focuses main h1 on route transitions', async () => {
    const user = userEvent.setup();

    renderWithProviders(
      <>
        <RouteFocusManager />
        <nav>
          <Link to="/inventory">Go Inventory</Link>
          <Link to="/unknown-path">Go Missing</Link>
        </nav>
        <Routes>
          <Route path="/" element={<h1>Home Heading</h1>} />
          <Route path="/inventory" element={<h1>Inventory Heading</h1>} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </>,
      { initialEntries: ['/'] },
    );

    expect(document.title).toBe('Home - FleetNexus');

    await user.click(screen.getByRole('link', { name: 'Go Inventory' }));
    expect(document.title).toBe('Inventory - FleetNexus');
    const inventoryHeading = screen.getByRole('heading', {
      level: 1,
      name: 'Inventory Heading',
    });
    expect(document.activeElement).toBe(inventoryHeading);

    await user.click(screen.getByRole('link', { name: 'Go Missing' }));
    expect(document.title).toBe('Not Found - FleetNexus');
    expect(
      screen.getByText('Sorry, the content you are looking for does not exist.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Return Home' })).toHaveAttribute(
      'href',
      '/',
    );
  });
});
