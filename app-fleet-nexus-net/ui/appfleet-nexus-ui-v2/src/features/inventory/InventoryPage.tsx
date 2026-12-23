import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import {
  useContactsQuery,
  useContactsSummaryQuery,
  useCreateContactMutation,
  useDeleteContactMutation,
  useUpdateContactMutation,
  getContactById,
} from '@/api/contacts.api';
import {
  getVehicleById,
  useCreateVehicleMutation,
  useDeleteVehicleMutation,
  useUpdateVehicleMutation,
  useVehiclesQuery,
} from '@/api/vehicles.api';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import type {
  ContactDetailDto,
  ContactSummaryDto,
  ContactUpsertRequest,
} from '@/types/contact.types';
import type {
  VehicleDetailDto,
  VehicleDto,
  VehicleUpsertRequest,
} from '@/types/vehicle.types';
import { ContactDialog } from './contact-dialog/ContactDialog';
import { ContactsTab } from './ContactsTab';
import styles from './InventoryPage.module.css';
import { ReassignModal } from './ReassignModal';
import { VehicleDialog } from './VehicleDialog';
import { VehiclesTab } from './VehiclesTab';

type InventoryTabId = 'vehicles' | 'contacts';

const TAB_ORDER: readonly InventoryTabId[] = ['vehicles', 'contacts'];

const EMPTY_VEHICLES: VehicleDto[] = [];
const EMPTY_CONTACTS: ContactSummaryDto[] = [];

interface DeleteTarget {
  kind: 'vehicle' | 'contact';
  id: string;
  label: string;
}

function toErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message;
  }
  return fallback;
}

export function InventoryPage() {
  const [activeTab, setActiveTab] = useState<InventoryTabId>('vehicles');
  const tabRefs = useRef<Record<InventoryTabId, HTMLButtonElement | null>>({
    vehicles: null,
    contacts: null,
  });
  const isOpeningEditorRef = useRef(false);

  const vehiclesQuery = useVehiclesQuery();
  const contactsQuery = useContactsQuery();
  const contactsSummaryQuery = useContactsSummaryQuery();

  const vehicles = vehiclesQuery.data ?? EMPTY_VEHICLES;
  const contacts = contactsQuery.data ?? EMPTY_CONTACTS;

  const createVehicleMutation = useCreateVehicleMutation();
  const updateVehicleMutation = useUpdateVehicleMutation();
  const deleteVehicleMutation = useDeleteVehicleMutation();
  const createContactMutation = useCreateContactMutation();
  const updateContactMutation = useUpdateContactMutation();
  const deleteContactMutation = useDeleteContactMutation();

  // Vehicle create / edit dialog (stable state references — never inline literals)
  const [isVehicleDialogOpen, setIsVehicleDialogOpen] = useState(false);
  const [editingVehicle, setEditingVehicle] =
    useState<VehicleDetailDto | null>(null);
  const [vehicleDialogError, setVehicleDialogError] = useState<string | null>(
    null,
  );

  // Vehicle reassign modal
  const [reassignVehicle, setReassignVehicle] = useState<VehicleDto | null>(
    null,
  );

  // Contact create / edit dialog (stable state references — never inline literals)
  const [isContactDialogOpen, setIsContactDialogOpen] = useState(false);
  const [editingContact, setEditingContact] =
    useState<ContactDetailDto | null>(null);
  const [contactDialogError, setContactDialogError] = useState<string | null>(
    null,
  );

  // Delete confirmation (I-005 / GAP-08)
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Page-level error (e.g. failing to hydrate an edit dialog)
  const [pageError, setPageError] = useState<string | null>(null);

  useEffect(() => {
    const previousTitle = document.title;
    document.title = 'Inventory - FleetNexus';
    return () => {
      document.title = previousTitle;
    };
  }, []);

  // ───────────────── Tabs (WAI-ARIA APG) ─────────────────

  const handleTabKeyDown = (
    event: ReactKeyboardEvent<HTMLButtonElement>,
    current: InventoryTabId,
  ) => {
    const currentIndex = TAB_ORDER.indexOf(current);
    let nextIndex: number;
    switch (event.key) {
      case 'ArrowRight':
        nextIndex = (currentIndex + 1) % TAB_ORDER.length;
        break;
      case 'ArrowLeft':
        nextIndex = (currentIndex - 1 + TAB_ORDER.length) % TAB_ORDER.length;
        break;
      case 'Home':
        nextIndex = 0;
        break;
      case 'End':
        nextIndex = TAB_ORDER.length - 1;
        break;
      default:
        return;
    }
    event.preventDefault();
    const nextTab = TAB_ORDER[nextIndex];
    setActiveTab(nextTab);
    tabRefs.current[nextTab]?.focus();
  };

  // ───────────────── Vehicle actions ─────────────────

  const handleAddVehicle = () => {
    setPageError(null);
    setVehicleDialogError(null);
    setEditingVehicle(null);
    setIsVehicleDialogOpen(true);
  };

  const handleEditVehicle = async (vehicle: VehicleDto) => {
    if (isOpeningEditorRef.current) {
      return;
    }
    isOpeningEditorRef.current = true;
    setPageError(null);
    try {
      const detail = await getVehicleById(vehicle.id);
      setVehicleDialogError(null);
      setEditingVehicle(detail);
      setIsVehicleDialogOpen(true);
    } catch (error) {
      setPageError(
        toErrorMessage(error, 'Could not load vehicle details. Please retry.'),
      );
    } finally {
      isOpeningEditorRef.current = false;
    }
  };

  const handleCloseVehicleDialog = () => {
    setIsVehicleDialogOpen(false);
    setEditingVehicle(null);
    setVehicleDialogError(null);
  };

  const handleSaveVehicle = async (request: VehicleUpsertRequest) => {
    setVehicleDialogError(null);
    try {
      if (editingVehicle) {
        await updateVehicleMutation.mutateAsync({
          id: editingVehicle.id,
          data: request,
        });
      } else {
        await createVehicleMutation.mutateAsync(request);
      }
      handleCloseVehicleDialog();
    } catch (error) {
      setVehicleDialogError(
        toErrorMessage(error, 'Failed to save the vehicle. Please check inputs.'),
      );
    }
  };

  const handleReassignSaved = () => {
    setReassignVehicle(null);
  };

  // ───────────────── Contact actions ─────────────────

  const handleAddContact = () => {
    setPageError(null);
    setContactDialogError(null);
    setEditingContact(null);
    setIsContactDialogOpen(true);
  };

  const handleEditContact = async (contact: ContactSummaryDto) => {
    if (isOpeningEditorRef.current) {
      return;
    }
    isOpeningEditorRef.current = true;
    setPageError(null);
    try {
      // GAP-06: hydrate the full detail so `vehicleAssignments` are preserved on PUT.
      const detail = await getContactById(contact.id);
      setContactDialogError(null);
      setEditingContact(detail);
      setIsContactDialogOpen(true);
    } catch (error) {
      setPageError(
        toErrorMessage(error, 'Could not load contact details. Please retry.'),
      );
    } finally {
      isOpeningEditorRef.current = false;
    }
  };

  const handleCloseContactDialog = () => {
    setIsContactDialogOpen(false);
    setEditingContact(null);
    setContactDialogError(null);
  };

  const handleSaveContact = async (request: ContactUpsertRequest) => {
    setContactDialogError(null);
    try {
      if (editingContact) {
        await updateContactMutation.mutateAsync({
          id: editingContact.id,
          data: request,
        });
      } else {
        await createContactMutation.mutateAsync(request);
      }
      handleCloseContactDialog();
    } catch (error) {
      setContactDialogError(
        toErrorMessage(error, 'Failed to save the contact. Please check your inputs.'),
      );
    }
  };

  // ───────────────── Delete confirmation (I-005 / GAP-08) ─────────────────

  const handleRequestDeleteVehicle = (vehicle: VehicleDto) => {
    setDeleteError(null);
    setDeleteTarget({
      kind: 'vehicle',
      id: vehicle.id,
      label: `Unit ${vehicle.unitNumber}`,
    });
  };

  const handleRequestDeleteContact = (contact: ContactSummaryDto) => {
    setDeleteError(null);
    setDeleteTarget({
      kind: 'contact',
      id: contact.id,
      label: contact.fullName,
    });
  };

  const handleCancelDelete = () => {
    setDeleteTarget(null);
    setDeleteError(null);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) {
      return;
    }
    setDeleteError(null);
    try {
      if (deleteTarget.kind === 'vehicle') {
        await deleteVehicleMutation.mutateAsync(deleteTarget.id);
      } else {
        await deleteContactMutation.mutateAsync(deleteTarget.id);
      }
      setDeleteTarget(null);
    } catch (error) {
      // Keep the dialog open so the server reason (e.g. 409 / I-005) stays visible.
      setDeleteError(
        toErrorMessage(
          error,
          deleteTarget.kind === 'vehicle'
            ? 'Failed to delete the vehicle.'
            : 'Failed to delete contact.',
        ),
      );
    }
  };

  const isDeleting =
    deleteVehicleMutation.isPending || deleteContactMutation.isPending;
  const isSavingVehicle =
    createVehicleMutation.isPending || updateVehicleMutation.isPending;
  const isSavingContact =
    createContactMutation.isPending || updateContactMutation.isPending;

  const showVehicleCount = !vehiclesQuery.isLoading && vehiclesQuery.data;
  const showContactCount = !contactsQuery.isLoading && contactsQuery.data;

  return (
    <div className={`${styles.inventoryContainer} py-4`}>
      <div className="d-flex justify-content-between align-items-center mb-4 flex-wrap gap-3">
        <div>
          <h1 className="display-6 fw-bold text-dark mb-1">
            Inventory Management
          </h1>
          <p className="text-muted mb-0">
            Manage your company&apos;s fleet vehicles and key directory
            contacts.
          </p>
        </div>
      </div>

      {pageError ? (
        <div
          className="alert alert-modern alert-modern-danger mb-4 animate-fade-in"
          role="alert"
        >
          <i
            className="bi bi-exclamation-triangle-fill fs-5"
            aria-hidden="true"
          />
          <div className="d-flex justify-content-between w-100 align-items-center gap-2">
            <span>{pageError}</span>
            <button
              type="button"
              className="btn-close btn-close-sm"
              aria-label="Dismiss error"
              onClick={() => setPageError(null)}
            />
          </div>
        </div>
      ) : null}

      <div
        className={`${styles.inventoryTabs} mb-4`}
        role="tablist"
        aria-label="Inventory sections"
      >
        <button
          type="button"
          role="tab"
          id="tab-vehicles"
          aria-selected={activeTab === 'vehicles'}
          aria-controls="panel-vehicles"
          tabIndex={activeTab === 'vehicles' ? 0 : -1}
          className={`${styles.tabBtn} ${activeTab === 'vehicles' ? styles.active : ''}`}
          ref={(element) => {
            tabRefs.current.vehicles = element;
          }}
          onClick={() => setActiveTab('vehicles')}
          onKeyDown={(event) => handleTabKeyDown(event, 'vehicles')}
        >
          <i className="bi bi-truck me-2" aria-hidden="true" />
          Vehicles
          {showVehicleCount ? (
            <span className="badge bg-secondary ms-2 bg-opacity-25 text-secondary">
              {vehicles.length}
            </span>
          ) : null}
        </button>
        <button
          type="button"
          role="tab"
          id="tab-contacts"
          aria-selected={activeTab === 'contacts'}
          aria-controls="panel-contacts"
          tabIndex={activeTab === 'contacts' ? 0 : -1}
          className={`${styles.tabBtn} ${activeTab === 'contacts' ? styles.active : ''}`}
          ref={(element) => {
            tabRefs.current.contacts = element;
          }}
          onClick={() => setActiveTab('contacts')}
          onKeyDown={(event) => handleTabKeyDown(event, 'contacts')}
        >
          <i className="bi bi-people me-2" aria-hidden="true" />
          Contacts
          {showContactCount ? (
            <span className="badge bg-secondary ms-2 bg-opacity-25 text-secondary">
              {contacts.length}
            </span>
          ) : null}
        </button>
      </div>

      {activeTab === 'vehicles' ? (
        <div role="tabpanel" id="panel-vehicles" aria-labelledby="tab-vehicles">
          <VehiclesTab
            vehicles={vehicles}
            isLoading={vehiclesQuery.isLoading}
            isError={vehiclesQuery.isError}
            errorMessage={vehiclesQuery.error?.message ?? null}
            onRetry={() => {
              void vehiclesQuery.refetch();
            }}
            onAdd={handleAddVehicle}
            onReassign={setReassignVehicle}
            onEdit={(vehicle) => {
              void handleEditVehicle(vehicle);
            }}
            onDelete={handleRequestDeleteVehicle}
          />
        </div>
      ) : (
        <div role="tabpanel" id="panel-contacts" aria-labelledby="tab-contacts">
          <ContactsTab
            contacts={contacts}
            kpis={contactsSummaryQuery.data}
            isLoading={contactsQuery.isLoading}
            isError={contactsQuery.isError}
            errorMessage={contactsQuery.error?.message ?? null}
            onRetry={() => {
              void contactsQuery.refetch();
              void contactsSummaryQuery.refetch();
            }}
            onAdd={handleAddContact}
            onEdit={(contact) => {
              void handleEditContact(contact);
            }}
            onDelete={handleRequestDeleteContact}
          />
        </div>
      )}

      <VehicleDialog
        isOpen={isVehicleDialogOpen}
        vehicle={editingVehicle}
        availableContacts={contacts}
        isSubmitting={isSavingVehicle}
        errorMessage={vehicleDialogError}
        onSave={handleSaveVehicle}
        onCancel={handleCloseVehicleDialog}
      />

      <ContactDialog
        isOpen={isContactDialogOpen}
        contact={editingContact}
        availableVehicles={vehicles}
        availableContacts={contacts}
        isSubmitting={isSavingContact}
        errorMessage={contactDialogError}
        onSave={handleSaveContact}
        onCancel={handleCloseContactDialog}
      />

      <ReassignModal
        isOpen={reassignVehicle !== null}
        vehicle={reassignVehicle}
        availableContacts={contacts}
        onSaved={handleReassignSaved}
        onCancel={() => setReassignVehicle(null)}
      />

      {deleteTarget ? (
        <ConfirmDialog
          isOpen
          variant="danger"
          title={
            deleteTarget.kind === 'vehicle' ? 'Delete Vehicle' : 'Delete Contact'
          }
          message={
            deleteTarget.kind === 'vehicle'
              ? `Are you sure you want to delete ${deleteTarget.label} from your inventory?`
              : `Are you sure you want to delete ${deleteTarget.label}?`
          }
          confirmLabel="Delete"
          isSubmitting={isDeleting}
          errorMessage={deleteError}
          onConfirm={() => {
            void handleConfirmDelete();
          }}
          onCancel={handleCancelDelete}
        />
      ) : null}
    </div>
  );
}
