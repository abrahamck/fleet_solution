import { useEffect, useId, useMemo, useState, type FormEvent } from 'react';
import { useCreateContactMutation } from '@/api/contacts.api';
import { BaseDialog } from '@/components/BaseDialog';
import { toVehicleUpsertRequest, vehicleSchema } from '@/schemas/vehicle.schema';
import type {
  AssociationRole,
  ContactDetailDto,
  ContactSummaryDto,
  ContactUpsertRequest,
  VehicleContactAssignmentDto,
} from '@/types/contact.types';
import {
  VEHICLE_STATUSES,
  VEHICLE_TYPES,
  type VehicleDetailDto,
  type VehicleUpsertRequest,
} from '@/types/vehicle.types';
import { formatContactType } from '@/utils/formatters';
import { normalizeUsState } from '@/utils/usStates';
import { ContactDialog } from './contact-dialog/ContactDialog';

export interface VehicleDialogProps {
  isOpen: boolean;
  vehicle?: VehicleDetailDto | null;
  availableContacts: ContactSummaryDto[];
  isSubmitting?: boolean;
  isInlineMode?: boolean;
  zIndexLevel?: 1 | 2;
  errorMessage?: string | null;
  onSave: (req: VehicleUpsertRequest) => Promise<void> | void;
  onCancel: () => void;
  onContactCreated?: (contact: ContactDetailDto) => void;
}

interface VehicleDraft {
  unitNumber: string;
  type: string;
  status: string;
  make: string;
  model: string;
  year: string;
  vin: string;
  licensePlate: string;
  licenseState: string;
  assignedContacts: VehicleContactAssignmentDto[];
  garageAddressLine1: string;
  garageCity: string;
  garageState: string;
  garagePostalCode: string;
}

type FieldErrorMap = Partial<Record<keyof VehicleDraft, string>>;

function createDraftFromVehicle(
  vehicle?: VehicleDetailDto | null,
): VehicleDraft {
  if (!vehicle) {
    return {
      unitNumber: '',
      type: '',
      status: 'Active',
      make: '',
      model: '',
      year: '',
      vin: '',
      licensePlate: '',
      licenseState: '',
      assignedContacts: [],
      garageAddressLine1: '',
      garageCity: '',
      garageState: '',
      garagePostalCode: '',
    };
  }

  const existingGarage = vehicle.contactAddresses?.find(
    (addr) => addr.label === 'Garage' || addr.isPrimary,
  );

  return {
    unitNumber: vehicle.unitNumber ?? '',
    type: vehicle.type ?? '',
    status: vehicle.status || 'Active',
    make: vehicle.make ?? '',
    model: vehicle.model ?? '',
    year: vehicle.year != null ? String(vehicle.year) : '',
    vin: vehicle.vin ?? '',
    licensePlate: vehicle.licensePlate ?? '',
    licenseState: vehicle.licenseState ?? '',
    assignedContacts: vehicle.assignedContacts
      ? vehicle.assignedContacts.map((item) => ({ ...item }))
      : [],
    garageAddressLine1: existingGarage?.addressLine1 ?? '',
    garageCity: existingGarage?.city ?? '',
    garageState: existingGarage?.state ?? '',
    garagePostalCode: existingGarage?.postalCode ?? '',
  };
}

export function VehicleDialog({
  isOpen,
  vehicle = null,
  availableContacts,
  isSubmitting = false,
  isInlineMode = false,
  zIndexLevel = 1,
  errorMessage = null,
  onSave,
  onCancel,
  onContactCreated,
}: VehicleDialogProps) {
  const idPrefix = useId();
  const formId = `${idPrefix}-vehicle-form`;
  const isEditMode = Boolean(vehicle?.id);

  const [draft, setDraft] = useState<VehicleDraft>(() =>
    createDraftFromVehicle(vehicle),
  );
  const [fieldErrors, setFieldErrors] = useState<FieldErrorMap>({});
  const [localError, setLocalError] = useState<string | null>(null);
  const [selectedContactId, setSelectedContactId] = useState<string>('');
  const [selectedRole, setSelectedRole] = useState<AssociationRole>('Driver');

  // INV-006 inline ContactDialog state
  const [addedContacts, setAddedContacts] = useState<ContactSummaryDto[]>([]);
  const [isInlineContactOpen, setIsInlineContactOpen] = useState(false);
  const [inlineContactError, setInlineContactError] = useState<string | null>(
    null,
  );

  const createContactMutation = useCreateContactMutation();

  useEffect(() => {
    if (isOpen) {
      setDraft(createDraftFromVehicle(vehicle));
      setFieldErrors({});
      setLocalError(null);
      setSelectedContactId('');
      setSelectedRole('Driver');
      setAddedContacts([]);
      setIsInlineContactOpen(false);
      setInlineContactError(null);
    }
  }, [isOpen, vehicle]);

  const selectableContacts = useMemo(() => {
    const byId = new Map<string, ContactSummaryDto>();
    for (const c of availableContacts) {
      byId.set(c.id, c);
    }
    for (const c of addedContacts) {
      byId.set(c.id, c);
    }
    return Array.from(byId.values());
  }, [availableContacts, addedContacts]);

  const updateField = <K extends keyof VehicleDraft>(
    field: K,
    value: VehicleDraft[K],
  ) => {
    setDraft((prev) => ({ ...prev, [field]: value }));
    setFieldErrors((prev) => {
      if (!prev[field]) {
        return prev;
      }
      const next = { ...prev };
      delete next[field];
      return next;
    });
    setLocalError(null);
  };

  const handleAssignContact = () => {
    setLocalError(null);
    if (!selectedContactId) {
      setLocalError('Please select a contact from the dropdown to assign.');
      return;
    }

    if (
      draft.assignedContacts.some((a) => a.contactId === selectedContactId)
    ) {
      setLocalError('This contact is already assigned to this vehicle.');
      return;
    }

    const match = selectableContacts.find((c) => c.id === selectedContactId);
    const nextAssignment: VehicleContactAssignmentDto = {
      contactId: selectedContactId,
      contactFullName: match?.fullName ?? null,
      vehicleUnitNumber: draft.unitNumber.trim() || null,
      associationRole: selectedRole,
      isPrimary: draft.assignedContacts.length === 0,
      assignedDate: new Date().toISOString(),
    };

    setDraft((prev) => ({
      ...prev,
      assignedContacts: [...prev.assignedContacts, nextAssignment],
    }));
    setFieldErrors((prev) => {
      if (!prev.assignedContacts) {
        return prev;
      }
      const next = { ...prev };
      delete next.assignedContacts;
      return next;
    });
    setSelectedContactId('');
  };

  const handleRemoveAssignment = (index: number) => {
    setLocalError(null);
    setDraft((prev) => {
      if (index < 0 || index >= prev.assignedContacts.length) {
        return prev;
      }
      const wasPrimary = prev.assignedContacts[index].isPrimary;
      const next = prev.assignedContacts.filter((_, i) => i !== index);
      if (wasPrimary && next.length > 0) {
        next[0] = { ...next[0], isPrimary: true };
      }
      return { ...prev, assignedContacts: next };
    });
  };

  const handleSetPrimaryAssignment = (index: number) => {
    setDraft((prev) => ({
      ...prev,
      assignedContacts: prev.assignedContacts.map((item, i) => ({
        ...item,
        isPrimary: i === index,
      })),
    }));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLocalError(null);
    setFieldErrors({});

    const parsed = vehicleSchema.safeParse({
      unitNumber: draft.unitNumber,
      vin: draft.vin,
      make: draft.make,
      model: draft.model,
      year: draft.year,
      licensePlate: draft.licensePlate,
      licenseState: draft.licenseState,
      type: draft.type,
      status: draft.status,
      assignedContacts: draft.assignedContacts,
      garageAddressLine1: draft.garageAddressLine1,
      garageCity: draft.garageCity,
      garageState: draft.garageState,
      garagePostalCode: draft.garagePostalCode,
    });

    if (!parsed.success) {
      const nextErrors: FieldErrorMap = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof VehicleDraft | undefined;
        if (key && !nextErrors[key]) {
          nextErrors[key] = issue.message;
        }
      }
      setFieldErrors(nextErrors);
      if (nextErrors.assignedContacts) {
        setLocalError(nextErrors.assignedContacts);
      } else {
        setLocalError(
          parsed.error.issues[0]?.message ??
            'Please review the highlighted fields.',
        );
      }
      return;
    }

    const request = toVehicleUpsertRequest(parsed.data);
    await onSave(request);
  };

  const handleCancel = () => {
    if (isSubmitting) {
      return;
    }
    setLocalError(null);
    onCancel();
  };

  // INV-006 inline ContactDialog handlers
  const handleOpenInlineContact = () => {
    setInlineContactError(null);
    setIsInlineContactOpen(true);
  };

  const handleCloseInlineContact = () => {
    if (createContactMutation.isPending) {
      return;
    }
    setIsInlineContactOpen(false);
    setInlineContactError(null);
  };

  const handleInlineContactSaved = async (req: ContactUpsertRequest) => {
    setInlineContactError(null);
    try {
      const created = await createContactMutation.mutateAsync(req);
      const summary: ContactSummaryDto = {
        id: created.id,
        uniqueId: created.uniqueId,
        fullName: created.fullName,
        contactType: created.contactType,
        status: created.status,
        primaryPhone: created.primaryPhone,
        primaryEmail: created.primaryEmail,
        primaryAddress: created.primaryAddress,
        assignedVehicleCount: created.assignedVehicleCount,
      };

      setAddedContacts((prev) => [...prev, summary]);
      setDraft((prev) => {
        if (prev.assignedContacts.some((a) => a.contactId === created.id)) {
          return prev;
        }
        return {
          ...prev,
          assignedContacts: [
            ...prev.assignedContacts,
            {
              contactId: created.id,
              contactFullName: created.fullName,
              vehicleUnitNumber: prev.unitNumber.trim() || null,
              associationRole:
                created.contactType === 'Driver'
                  ? 'Driver'
                  : 'ResponsibleContact',
              isPrimary: prev.assignedContacts.length === 0,
              assignedDate: new Date().toISOString(),
            },
          ],
        };
      });
      setFieldErrors((prev) => {
        if (!prev.assignedContacts) {
          return prev;
        }
        const next = { ...prev };
        delete next.assignedContacts;
        return next;
      });
      setLocalError(null);
      onContactCreated?.(created);
      setIsInlineContactOpen(false);
    } catch (error) {
      setInlineContactError(
        error instanceof Error ? error.message : 'Failed to save contact.',
      );
    }
  };

  const dialogTitle = isEditMode
    ? `Edit Vehicle (Unit ${draft.unitNumber || vehicle?.unitNumber || ''})`
    : 'Add Vehicle';

  const bannerError = errorMessage || localError;

  const footer = (
    <div className="d-flex justify-content-end gap-2 w-100">
      <button
        type="button"
        className="btn btn-secondary px-4 py-2"
        onClick={handleCancel}
        disabled={isSubmitting}
      >
        Cancel
      </button>
      <button
        type="submit"
        form={formId}
        className="btn btn-primary px-4 py-2 d-flex align-items-center gap-2 shadow-sm"
        disabled={isSubmitting}
      >
        {isSubmitting ? (
          <>
            <span
              className="spinner-border spinner-border-sm"
              role="status"
              aria-hidden="true"
            />
            <span>Saving...</span>
          </>
        ) : (
          <>
            <i className="bi bi-check-lg" aria-hidden="true" />
            <span>Save Vehicle</span>
          </>
        )}
      </button>
    </div>
  );

  return (
    <>
      <BaseDialog
        isOpen={isOpen}
        title={dialogTitle}
        subtitle="Configure vehicle specifications, driver assignments, and garage location."
        iconClass={isEditMode ? 'bi bi-pencil-square' : 'bi bi-truck'}
        size="xl"
        isSubmitting={isSubmitting}
        zIndexLevel={zIndexLevel}
        onClose={handleCancel}
        footer={footer}
      >
        <form id={formId} onSubmit={(e) => void handleSubmit(e)} noValidate>
          {bannerError ? (
            <div
              className="alert alert-modern alert-modern-danger mb-3 animate-fade-in"
              role="alert"
            >
              <i
                className="bi bi-exclamation-triangle-fill fs-5"
                aria-hidden="true"
              />
              <div>{bannerError}</div>
            </div>
          ) : null}

          {/* Section 1: Specifications */}
          <div className="mb-4">
            <div className="section-header-title">
              <i className="bi bi-truck text-primary" aria-hidden="true" />
              <span>Vehicle Specifications</span>
            </div>
            <p className="section-header-desc">
              Enter vehicle identification, type, status, and registration
              details.
            </p>

            <div className="row g-3">
              <div className="col-md-4">
                <label
                  className="form-label-custom"
                  htmlFor={`${idPrefix}-unit-number`}
                >
                  Unit Number <span className="required-star">*</span>
                </label>
                <input
                  id={`${idPrefix}-unit-number`}
                  type="text"
                  className={`form-control-custom${fieldErrors.unitNumber ? ' form-control-error' : ''}`}
                  placeholder="e.g. 101, TR-20"
                  value={draft.unitNumber}
                  onChange={(e) => updateField('unitNumber', e.target.value)}
                  aria-invalid={Boolean(fieldErrors.unitNumber)}
                  aria-describedby={
                    fieldErrors.unitNumber
                      ? `${idPrefix}-unit-number-error`
                      : undefined
                  }
                  disabled={isSubmitting}
                />
                {fieldErrors.unitNumber ? (
                  <span
                    id={`${idPrefix}-unit-number-error`}
                    className="form-error-msg"
                  >
                    {fieldErrors.unitNumber}
                  </span>
                ) : null}
              </div>

              <div className="col-md-4">
                <label
                  className="form-label-custom"
                  htmlFor={`${idPrefix}-type`}
                >
                  Type
                </label>
                <select
                  id={`${idPrefix}-type`}
                  className="form-select-custom"
                  value={draft.type}
                  onChange={(e) => updateField('type', e.target.value)}
                  disabled={isSubmitting}
                >
                  <option value="">Select Type...</option>
                  {VEHICLE_TYPES.map((typeOption) => (
                    <option key={typeOption} value={typeOption}>
                      {typeOption}
                    </option>
                  ))}
                </select>
              </div>

              <div className="col-md-4">
                <label
                  className="form-label-custom"
                  htmlFor={`${idPrefix}-status`}
                >
                  Status
                </label>
                <select
                  id={`${idPrefix}-status`}
                  className="form-select-custom"
                  value={draft.status}
                  onChange={(e) => updateField('status', e.target.value)}
                  disabled={isSubmitting}
                >
                  {VEHICLE_STATUSES.map((statusOption) => (
                    <option key={statusOption} value={statusOption}>
                      {statusOption}
                    </option>
                  ))}
                </select>
              </div>

              <div className="col-md-4">
                <label
                  className="form-label-custom"
                  htmlFor={`${idPrefix}-make`}
                >
                  Make
                </label>
                <input
                  id={`${idPrefix}-make`}
                  type="text"
                  className="form-control-custom"
                  placeholder="e.g. Ford, Freightliner"
                  value={draft.make}
                  onChange={(e) => updateField('make', e.target.value)}
                  disabled={isSubmitting}
                />
              </div>

              <div className="col-md-4">
                <label
                  className="form-label-custom"
                  htmlFor={`${idPrefix}-model`}
                >
                  Model
                </label>
                <input
                  id={`${idPrefix}-model`}
                  type="text"
                  className="form-control-custom"
                  placeholder="e.g. Cascadia, F-250"
                  value={draft.model}
                  onChange={(e) => updateField('model', e.target.value)}
                  disabled={isSubmitting}
                />
              </div>

              <div className="col-md-4">
                <label
                  className="form-label-custom"
                  htmlFor={`${idPrefix}-year`}
                >
                  Year
                </label>
                <input
                  id={`${idPrefix}-year`}
                  type="number"
                  className={`form-control-custom${fieldErrors.year ? ' form-control-error' : ''}`}
                  placeholder="e.g. 2024"
                  value={draft.year}
                  onChange={(e) => updateField('year', e.target.value)}
                  aria-invalid={Boolean(fieldErrors.year)}
                  aria-describedby={
                    fieldErrors.year ? `${idPrefix}-year-error` : undefined
                  }
                  disabled={isSubmitting}
                />
                {fieldErrors.year ? (
                  <span id={`${idPrefix}-year-error`} className="form-error-msg">
                    {fieldErrors.year}
                  </span>
                ) : null}
              </div>

              <div className="col-md-6">
                <label
                  className="form-label-custom"
                  htmlFor={`${idPrefix}-vin`}
                >
                  VIN (17 characters)
                </label>
                <input
                  id={`${idPrefix}-vin`}
                  type="text"
                  className="form-control-custom"
                  placeholder="Enter VIN"
                  value={draft.vin}
                  onChange={(e) => updateField('vin', e.target.value)}
                  disabled={isSubmitting}
                />
              </div>

              <div className="col-md-4">
                <label
                  className="form-label-custom"
                  htmlFor={`${idPrefix}-license-plate`}
                >
                  License Plate
                </label>
                <input
                  id={`${idPrefix}-license-plate`}
                  type="text"
                  className="form-control-custom"
                  placeholder="e.g. TX-12345"
                  value={draft.licensePlate}
                  onChange={(e) => updateField('licensePlate', e.target.value)}
                  disabled={isSubmitting}
                />
              </div>

              <div className="col-md-2">
                <label
                  className="form-label-custom"
                  htmlFor={`${idPrefix}-license-state`}
                >
                  License State
                </label>
                <input
                  id={`${idPrefix}-license-state`}
                  type="text"
                  className={`form-control-custom text-uppercase${fieldErrors.licenseState ? ' form-control-error' : ''}`}
                  placeholder="TX"
                  value={draft.licenseState}
                  onChange={(e) => updateField('licenseState', e.target.value)}
                  onBlur={(e) => {
                    const normalized = normalizeUsState(e.target.value);
                    if (normalized && normalized !== e.target.value) {
                      updateField('licenseState', normalized);
                    }
                  }}
                  aria-invalid={Boolean(fieldErrors.licenseState)}
                  aria-describedby={
                    fieldErrors.licenseState
                      ? `${idPrefix}-license-state-error`
                      : undefined
                  }
                  disabled={isSubmitting}
                />
                {fieldErrors.licenseState ? (
                  <span
                    id={`${idPrefix}-license-state-error`}
                    className="form-error-msg"
                  >
                    {fieldErrors.licenseState}
                  </span>
                ) : null}
              </div>
            </div>
          </div>

          {/* Section 2: Contact Assignments (Invariant I-002 + INV-006) */}
          <div className="mb-4 pt-3 border-top">
            <div className="d-flex justify-content-between align-items-center mb-1 flex-wrap gap-2">
              <div className="section-header-title mb-0">
                <i
                  className="bi bi-people-fill text-primary"
                  aria-hidden="true"
                />
                <span>
                  Contact Assignments <span className="required-star">*</span>
                </span>
              </div>
              {!isInlineMode ? (
                <button
                  type="button"
                  className="btn btn-outline-primary btn-sm d-inline-flex align-items-center gap-1 shadow-2xs"
                  onClick={handleOpenInlineContact}
                  disabled={isSubmitting}
                  title="Create a new contact in the directory"
                >
                  <i className="bi bi-person-plus-fill" aria-hidden="true" /> +
                  Add New Driver / Contact
                </button>
              ) : null}
            </div>
            <p className="section-header-desc">
              At least one contact must be assigned to this vehicle (Invariant
              I-002 / AC-011).
            </p>

            {/* Assignment Picker Card */}
            <div className="repeatable-item-card mb-3">
              <div className="row g-3 align-items-end">
                <div className="col-md-5">
                  <label
                    className="form-label-custom"
                    htmlFor={`${idPrefix}-contact-select`}
                  >
                    Select Contact
                  </label>
                  <select
                    id={`${idPrefix}-contact-select`}
                    className="form-select-custom"
                    value={selectedContactId}
                    onChange={(e) => setSelectedContactId(e.target.value)}
                    disabled={isSubmitting}
                  >
                    <option value="">Choose a contact...</option>
                    {selectableContacts.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.fullName} ({c.contactType})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-md-4">
                  <label
                    className="form-label-custom"
                    htmlFor={`${idPrefix}-role-select`}
                  >
                    Role
                  </label>
                  <select
                    id={`${idPrefix}-role-select`}
                    className="form-select-custom"
                    value={selectedRole}
                    onChange={(e) =>
                      setSelectedRole(e.target.value as AssociationRole)
                    }
                    disabled={isSubmitting}
                  >
                    <option value="Driver">Driver</option>
                    <option value="ResponsibleContact">
                      Responsible Contact
                    </option>
                  </select>
                </div>
                <div className="col-md-3">
                  <button
                    type="button"
                    className="btn btn-primary w-100 py-2 d-flex align-items-center justify-content-center gap-1 shadow-sm"
                    onClick={handleAssignContact}
                    disabled={isSubmitting}
                  >
                    <i className="bi bi-person-plus" aria-hidden="true" /> Assign
                  </button>
                </div>
              </div>
            </div>

            {draft.assignedContacts.length > 0 ? (
              <div className="table-responsive border rounded-3 bg-white shadow-2xs">
                <table className="table table-sm align-middle mb-0">
                  <thead className="table-light">
                    <tr>
                      <th className="ps-3 py-2 text-muted small text-uppercase">
                        Contact Name
                      </th>
                      <th className="py-2 text-muted small text-uppercase">
                        Role
                      </th>
                      <th className="py-2 text-muted small text-uppercase">
                        Primary Contact
                      </th>
                      <th className="text-end pe-3 py-2 text-muted small text-uppercase">
                        Remove
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {draft.assignedContacts.map((assignment, index) => {
                      const contactName =
                        assignment.contactFullName ??
                        selectableContacts.find(
                          (c) => c.id === assignment.contactId,
                        )?.fullName ??
                        'Assigned Contact';
                      const primarySwitchId = `${idPrefix}-vc-primary-${index}`;

                      return (
                        <tr
                          key={
                            assignment.id ?? `${assignment.contactId}-${index}`
                          }
                        >
                          <td className="ps-3 fw-semibold text-dark">
                            {contactName}
                          </td>
                          <td>
                            <span className="badge bg-light text-dark border px-2 py-1">
                              {formatContactType(assignment.associationRole)}
                            </span>
                          </td>
                          <td>
                            <label
                              className="form-switch-custom"
                              htmlFor={primarySwitchId}
                            >
                              <input
                                id={primarySwitchId}
                                type="checkbox"
                                checked={assignment.isPrimary}
                                onChange={() =>
                                  handleSetPrimaryAssignment(index)
                                }
                                disabled={isSubmitting}
                              />
                              <span
                                className={`small fw-semibold ${
                                  assignment.isPrimary
                                    ? 'text-primary'
                                    : 'text-muted'
                                }`}
                              >
                                {assignment.isPrimary ? 'Primary' : 'Alternate'}
                              </span>
                            </label>
                          </td>
                          <td className="text-end pe-3">
                            <button
                              type="button"
                              className="btn-trash-custom ms-auto"
                              onClick={() => handleRemoveAssignment(index)}
                              title="Remove contact"
                              aria-label={`Remove ${contactName}`}
                              disabled={isSubmitting}
                            >
                              <i className="bi bi-trash" aria-hidden="true" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="alert alert-warning-custom py-2 px-3 small d-flex align-items-center gap-2">
                <i
                  className="bi bi-exclamation-triangle-fill fs-5"
                  aria-hidden="true"
                />
                <span>
                  No contacts assigned yet. Please select and assign at least
                  one contact above before saving.
                </span>
              </div>
            )}
          </div>

          {/* Section 3: Garage Location (Optional, conditional validation) */}
          <div className="pt-3 border-top">
            <div className="section-header-title">
              <i
                className="bi bi-geo-alt-fill text-primary"
                aria-hidden="true"
              />
              <span>Primary Garage Location (Optional)</span>
            </div>
            <p className="section-header-desc">
              Specify the primary parking depot or base garage for this vehicle.
            </p>

            <div className="row g-3">
              <div className="col-md-12">
                <label
                  className="form-label-custom"
                  htmlFor={`${idPrefix}-garage-line1`}
                >
                  Garage Street Address
                </label>
                <input
                  id={`${idPrefix}-garage-line1`}
                  type="text"
                  className={`form-control-custom${fieldErrors.garageAddressLine1 ? ' form-control-error' : ''}`}
                  placeholder="e.g. 100 Fleet Depot Way"
                  value={draft.garageAddressLine1}
                  onChange={(e) =>
                    updateField('garageAddressLine1', e.target.value)
                  }
                  aria-invalid={Boolean(fieldErrors.garageAddressLine1)}
                  aria-describedby={
                    fieldErrors.garageAddressLine1
                      ? `${idPrefix}-garage-line1-error`
                      : undefined
                  }
                  disabled={isSubmitting}
                />
                {fieldErrors.garageAddressLine1 ? (
                  <span
                    id={`${idPrefix}-garage-line1-error`}
                    className="form-error-msg"
                  >
                    {fieldErrors.garageAddressLine1}
                  </span>
                ) : null}
              </div>

              <div className="col-md-5">
                <label
                  className="form-label-custom"
                  htmlFor={`${idPrefix}-garage-city`}
                >
                  Garage City
                </label>
                <input
                  id={`${idPrefix}-garage-city`}
                  type="text"
                  className={`form-control-custom${fieldErrors.garageCity ? ' form-control-error' : ''}`}
                  placeholder="City"
                  value={draft.garageCity}
                  onChange={(e) => updateField('garageCity', e.target.value)}
                  aria-invalid={Boolean(fieldErrors.garageCity)}
                  aria-describedby={
                    fieldErrors.garageCity
                      ? `${idPrefix}-garage-city-error`
                      : undefined
                  }
                  disabled={isSubmitting}
                />
                {fieldErrors.garageCity ? (
                  <span
                    id={`${idPrefix}-garage-city-error`}
                    className="form-error-msg"
                  >
                    {fieldErrors.garageCity}
                  </span>
                ) : null}
              </div>

              <div className="col-md-3">
                <label
                  className="form-label-custom"
                  htmlFor={`${idPrefix}-garage-state`}
                >
                  Garage State
                </label>
                <input
                  id={`${idPrefix}-garage-state`}
                  type="text"
                  className={`form-control-custom text-uppercase${fieldErrors.garageState ? ' form-control-error' : ''}`}
                  placeholder="e.g. TX"
                  value={draft.garageState}
                  onChange={(e) => updateField('garageState', e.target.value)}
                  onBlur={(e) => {
                    const normalized = normalizeUsState(e.target.value);
                    if (normalized && normalized !== e.target.value) {
                      updateField('garageState', normalized);
                    }
                  }}
                  aria-invalid={Boolean(fieldErrors.garageState)}
                  aria-describedby={
                    fieldErrors.garageState
                      ? `${idPrefix}-garage-state-error`
                      : undefined
                  }
                  disabled={isSubmitting}
                />
                {fieldErrors.garageState ? (
                  <span
                    id={`${idPrefix}-garage-state-error`}
                    className="form-error-msg"
                  >
                    {fieldErrors.garageState}
                  </span>
                ) : null}
              </div>

              <div className="col-md-4">
                <label
                  className="form-label-custom"
                  htmlFor={`${idPrefix}-garage-postal`}
                >
                  Postal Code
                </label>
                <input
                  id={`${idPrefix}-garage-postal`}
                  type="text"
                  className={`form-control-custom${fieldErrors.garagePostalCode ? ' form-control-error' : ''}`}
                  placeholder="ZIP code"
                  value={draft.garagePostalCode}
                  onChange={(e) =>
                    updateField('garagePostalCode', e.target.value)
                  }
                  aria-invalid={Boolean(fieldErrors.garagePostalCode)}
                  aria-describedby={
                    fieldErrors.garagePostalCode
                      ? `${idPrefix}-garage-postal-error`
                      : undefined
                  }
                  disabled={isSubmitting}
                />
                {fieldErrors.garagePostalCode ? (
                  <span
                    id={`${idPrefix}-garage-postal-error`}
                    className="form-error-msg"
                  >
                    {fieldErrors.garagePostalCode}
                  </span>
                ) : null}
              </div>
            </div>
          </div>
        </form>
      </BaseDialog>

      {/* INV-006: Inline child ContactDialog (depth-1 recursion guard via isInlineMode=true) */}
      {!isInlineMode && isInlineContactOpen ? (
        <ContactDialog
          isOpen={isInlineContactOpen}
          isInlineMode={true}
          zIndexLevel={2}
          isSubmitting={createContactMutation.isPending}
          errorMessage={inlineContactError}
          onSave={handleInlineContactSaved}
          onCancel={handleCloseInlineContact}
        />
      ) : null}
    </>
  );
}
