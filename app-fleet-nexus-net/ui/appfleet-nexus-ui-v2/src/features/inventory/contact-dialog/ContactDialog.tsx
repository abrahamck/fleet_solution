import { useEffect, useId, useMemo, useState } from 'react';
import { useContactsQuery } from '@/api/contacts.api';
import { useCreateVehicleMutation } from '@/api/vehicles.api';
import { BaseDialog } from '@/components/BaseDialog';
import {
  contactStep1Schema,
  contactStep2Schema,
  contactStep3Schema,
  contactStep4Schema,
  contactUpsertSchema,
  toContactUpsertRequest,
} from '@/schemas/contact.schema';
import type {
  ContactAddressDto,
  ContactDetailDto,
  ContactEmailDto,
  ContactPhoneDto,
  ContactSummaryDto,
  ContactUpsertRequest,
  VehicleContactAssignmentDto,
} from '@/types/contact.types';
import type { VehicleDto, VehicleUpsertRequest } from '@/types/vehicle.types';
import { VehicleDialog } from '../VehicleDialog';
import {
  StepAddressEmail,
  type EditableAddressField,
} from './StepAddressEmail';
import { StepCompliance } from './StepCompliance';
import { StepIdentity } from './StepIdentity';
import { StepPhones } from './StepPhones';
import { StepReview } from './StepReview';

export type ContactWizardStep = 1 | 2 | 3 | 4 | 5;

export interface ContactWizardDraft {
  uniqueId: string;
  firstName: string;
  middleName: string;
  lastName: string;
  contactType: string;
  status: string;
  jobTitle: string;
  licenseNumber: string;
  licenseState: string;
  licenseExpirationDate: string;
  medicalCertExpirationDate: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  notes: string;
  phones: ContactPhoneDto[];
  emails: ContactEmailDto[];
  addresses: ContactAddressDto[];
  vehicleAssignments: VehicleContactAssignmentDto[];
}

export interface ContactDialogProps {
  isOpen: boolean;
  contact?: ContactDetailDto | null;
  availableVehicles?: VehicleDto[];
  availableContacts?: ContactSummaryDto[];
  isSubmitting?: boolean;
  isInlineMode?: boolean;
  zIndexLevel?: 1 | 2;
  errorMessage?: string | null;
  onSave: (req: ContactUpsertRequest) => Promise<void> | void;
  onCancel: () => void;
  onVehicleCreated?: (vehicle: VehicleDto) => void;
}

const WIZARD_STEPS: ReadonlyArray<{ number: ContactWizardStep; label: string }> =
  [
    { number: 1, label: 'Identity' },
    { number: 2, label: 'Phones' },
    { number: 3, label: 'Address & Email' },
    { number: 4, label: 'Compliance' },
    { number: 5, label: 'Review' },
  ];

function createDefaultPhone(): ContactPhoneDto {
  return {
    label: 'Mobile',
    isPrimary: true,
    phoneNumber: '',
  };
}

function createDefaultAddress(): ContactAddressDto {
  return {
    label: 'Home',
    isPrimary: true,
    addressLine1: '',
    addressLine2: '',
    addressLine3: '',
    addressLine4: '',
    city: '',
    state: '',
    postalCode: '',
    country: 'USA',
  };
}

function createDraftFromContact(
  contact?: ContactDetailDto | null,
): ContactWizardDraft {
  if (!contact) {
    return {
      uniqueId: '',
      firstName: '',
      middleName: '',
      lastName: '',
      contactType: 'Driver',
      status: 'Active',
      jobTitle: '',
      licenseNumber: '',
      licenseState: '',
      licenseExpirationDate: '',
      medicalCertExpirationDate: '',
      emergencyContactName: '',
      emergencyContactPhone: '',
      notes: '',
      phones: [createDefaultPhone()],
      emails: [],
      addresses: [createDefaultAddress()],
      vehicleAssignments: [],
    };
  }

  return {
    uniqueId: contact.uniqueId ?? '',
    firstName: contact.firstName ?? '',
    middleName: contact.middleName ?? '',
    lastName: contact.lastName ?? '',
    contactType: contact.contactType || 'Driver',
    status: contact.status || 'Active',
    jobTitle: contact.jobTitle ?? '',
    licenseNumber: contact.licenseNumber ?? '',
    licenseState: contact.licenseState ?? '',
    licenseExpirationDate: contact.licenseExpirationDate ?? '',
    medicalCertExpirationDate: contact.medicalCertExpirationDate ?? '',
    emergencyContactName: contact.emergencyContactName ?? '',
    emergencyContactPhone: contact.emergencyContactPhone ?? '',
    notes: contact.notes ?? '',
    phones:
      contact.phones.length > 0
        ? contact.phones.map((p) => ({ ...p }))
        : [createDefaultPhone()],
    emails: contact.emails.map((e) => ({ ...e })),
    addresses:
      contact.addresses.length > 0
        ? contact.addresses.map((a) => ({
            ...a,
            country: a.country || 'USA',
          }))
        : [createDefaultAddress()],
    // GAP-06: explicitly preserve existing vehicleAssignments on Edit
    vehicleAssignments: contact.vehicleAssignments.map((va) => ({ ...va })),
  };
}

export function ContactDialog({
  isOpen,
  contact = null,
  availableVehicles = [],
  availableContacts,
  isSubmitting = false,
  isInlineMode = false,
  zIndexLevel = 1,
  errorMessage = null,
  onSave,
  onCancel,
  onVehicleCreated,
}: ContactDialogProps) {
  const dialogPrefix = useId();
  const isEditMode = Boolean(contact?.id);

  const [currentStep, setCurrentStep] = useState<ContactWizardStep>(1);
  const [draft, setDraft] = useState<ContactWizardDraft>(() =>
    createDraftFromContact(contact),
  );
  const [stepError, setStepError] = useState<string | null>(null);

  // INV-006 inline VehicleDialog state
  const [addedVehicles, setAddedVehicles] = useState<VehicleDto[]>([]);
  const [isInlineVehicleOpen, setIsInlineVehicleOpen] = useState(false);
  const [inlineVehicleError, setInlineVehicleError] = useState<string | null>(
    null,
  );

  const createVehicleMutation = useCreateVehicleMutation();
  const contactsQuery = useContactsQuery(
    undefined,
    isOpen && !isInlineMode && availableContacts === undefined,
  );

  useEffect(() => {
    if (isOpen) {
      setDraft(createDraftFromContact(contact));
      setCurrentStep(1);
      setStepError(null);
      setAddedVehicles([]);
      setIsInlineVehicleOpen(false);
      setInlineVehicleError(null);
    }
  }, [isOpen, contact]);

  const selectableVehicles = useMemo(() => {
    const byId = new Map<string, VehicleDto>();
    for (const v of availableVehicles) {
      byId.set(v.id, v);
    }
    for (const v of addedVehicles) {
      byId.set(v.id, v);
    }
    return Array.from(byId.values());
  }, [availableVehicles, addedVehicles]);

  const inlineVehicleContacts = useMemo<ContactSummaryDto[]>(() => {
    const source = availableContacts ?? contactsQuery.data ?? [];
    const byId = new Map<string, ContactSummaryDto>();
    for (const item of source) {
      byId.set(item.id, item);
    }
    if (contact?.id && !byId.has(contact.id)) {
      byId.set(contact.id, {
        id: contact.id,
        uniqueId: contact.uniqueId,
        fullName: contact.fullName,
        contactType: contact.contactType,
        status: contact.status,
        primaryPhone: contact.primaryPhone,
        primaryEmail: contact.primaryEmail,
        primaryAddress: contact.primaryAddress,
        assignedVehicleCount: contact.assignedVehicleCount,
      });
    }
    return Array.from(byId.values());
  }, [availableContacts, contactsQuery.data, contact]);

  const handleFieldChange = <K extends keyof ContactWizardDraft>(
    field: K,
    value: ContactWizardDraft[K],
  ) => {
    setDraft((prev) => ({ ...prev, [field]: value }));
    setStepError(null);
  };

  // Phone collection handlers (I-001)
  const handleAddPhone = () => {
    setDraft((prev) => ({
      ...prev,
      phones: [
        ...prev.phones,
        {
          label: 'Mobile',
          phoneNumber: '',
          isPrimary: prev.phones.length === 0,
        },
      ],
    }));
  };

  const handleRemovePhone = (index: number) => {
    setDraft((prev) => {
      if (prev.phones.length <= 1 || index < 0 || index >= prev.phones.length) {
        return prev;
      }
      const wasPrimary = prev.phones[index].isPrimary;
      const next = prev.phones.filter((_, i) => i !== index);
      if (wasPrimary && next.length > 0) {
        next[0] = { ...next[0], isPrimary: true };
      }
      return { ...prev, phones: next };
    });
  };

  const handleSetPrimaryPhone = (index: number) => {
    setDraft((prev) => ({
      ...prev,
      phones: prev.phones.map((p, i) => ({ ...p, isPrimary: i === index })),
    }));
  };

  const handleUpdatePhone = (
    index: number,
    field: 'phoneNumber' | 'label',
    value: string,
  ) => {
    setDraft((prev) => ({
      ...prev,
      phones: prev.phones.map((p, i) =>
        i === index ? { ...p, [field]: value } : p,
      ),
    }));
    setStepError(null);
  };

  // Address collection handlers (I-001)
  const handleAddAddress = () => {
    setDraft((prev) => ({
      ...prev,
      addresses: [
        ...prev.addresses,
        {
          ...createDefaultAddress(),
          isPrimary: prev.addresses.length === 0,
        },
      ],
    }));
  };

  const handleRemoveAddress = (index: number) => {
    setDraft((prev) => {
      if (
        prev.addresses.length <= 1 ||
        index < 0 ||
        index >= prev.addresses.length
      ) {
        return prev;
      }
      const wasPrimary = prev.addresses[index].isPrimary;
      const next = prev.addresses.filter((_, i) => i !== index);
      if (wasPrimary && next.length > 0) {
        next[0] = { ...next[0], isPrimary: true };
      }
      return { ...prev, addresses: next };
    });
  };

  const handleSetPrimaryAddress = (index: number) => {
    setDraft((prev) => ({
      ...prev,
      addresses: prev.addresses.map((a, i) => ({
        ...a,
        isPrimary: i === index,
      })),
    }));
  };

  const handleUpdateAddress = (
    index: number,
    field: EditableAddressField,
    value: string,
  ) => {
    setDraft((prev) => ({
      ...prev,
      addresses: prev.addresses.map((a, i) =>
        i === index ? { ...a, [field]: value } : a,
      ),
    }));
    setStepError(null);
  };

  // Email collection handlers (optional)
  const handleAddEmail = () => {
    setDraft((prev) => ({
      ...prev,
      emails: [
        ...prev.emails,
        {
          label: 'Work',
          emailAddress: '',
          isPrimary: prev.emails.length === 0,
        },
      ],
    }));
  };

  const handleRemoveEmail = (index: number) => {
    setDraft((prev) => {
      if (index < 0 || index >= prev.emails.length) {
        return prev;
      }
      const wasPrimary = prev.emails[index].isPrimary;
      const next = prev.emails.filter((_, i) => i !== index);
      if (wasPrimary && next.length > 0) {
        next[0] = { ...next[0], isPrimary: true };
      }
      return { ...prev, emails: next };
    });
  };

  const handleSetPrimaryEmail = (index: number) => {
    setDraft((prev) => ({
      ...prev,
      emails: prev.emails.map((e, i) => ({ ...e, isPrimary: i === index })),
    }));
  };

  const handleUpdateEmail = (
    index: number,
    field: 'emailAddress' | 'label',
    value: string,
  ) => {
    setDraft((prev) => ({
      ...prev,
      emails: prev.emails.map((e, i) =>
        i === index ? { ...e, [field]: value } : e,
      ),
    }));
    setStepError(null);
  };

  // Vehicle assignment handlers (Step 5)
  const handleAssignExistingVehicle = (vehicleId: string) => {
    const vehicle = selectableVehicles.find((v) => v.id === vehicleId);
    if (!vehicle) {
      return;
    }
    setDraft((prev) => {
      if (prev.vehicleAssignments.some((va) => va.vehicleId === vehicleId)) {
        return prev;
      }
      const nextAssignment: VehicleContactAssignmentDto = {
        vehicleId: vehicle.id,
        vehicleUnitNumber: vehicle.unitNumber,
        contactId: contact?.id ?? '',
        contactFullName:
          [prev.firstName, prev.lastName].filter(Boolean).join(' ') || null,
        associationRole:
          prev.contactType === 'Driver' ? 'Driver' : 'ResponsibleContact',
        isPrimary: true,
        assignedDate: new Date().toISOString(),
      };
      return {
        ...prev,
        vehicleAssignments: [...prev.vehicleAssignments, nextAssignment],
      };
    });
  };

  const handleRemoveVehicleAssignment = (index: number) => {
    setDraft((prev) => ({
      ...prev,
      vehicleAssignments: prev.vehicleAssignments.filter((_, i) => i !== index),
    }));
  };

  // Step validation
  const validateStep = (step: ContactWizardStep): boolean => {
    setStepError(null);

    if (step === 1) {
      const result = contactStep1Schema.safeParse({
        uniqueId: draft.uniqueId,
        firstName: draft.firstName,
        middleName: draft.middleName,
        lastName: draft.lastName,
        contactType: draft.contactType,
        status: draft.status,
        jobTitle: draft.jobTitle,
      });
      if (!result.success) {
        setStepError(result.error.issues[0]?.message ?? 'Invalid identity fields.');
        return false;
      }
      return true;
    }

    if (step === 2) {
      if (
        draft.phones.length === 0 ||
        draft.phones.every((p) => !p.phoneNumber.trim())
      ) {
        setStepError(
          'At least one phone number is required (Invariant I-001).',
        );
        return false;
      }
      const result = contactStep2Schema.safeParse({ phones: draft.phones });
      if (!result.success) {
        setStepError(result.error.issues[0]?.message ?? 'Invalid phone number.');
        return false;
      }
      if (!draft.phones.some((p) => p.isPrimary)) {
        setDraft((prev) => ({
          ...prev,
          phones: prev.phones.map((p, i) => ({ ...p, isPrimary: i === 0 })),
        }));
      }
      return true;
    }

    if (step === 3) {
      if (
        draft.addresses.length === 0 ||
        draft.addresses.every((a) => !(a.addressLine1 ?? '').trim())
      ) {
        setStepError(
          'At least one postal address is required (Invariant I-001).',
        );
        return false;
      }
      const result = contactStep3Schema.safeParse({
        addresses: draft.addresses,
        emails: draft.emails,
      });
      if (!result.success) {
        setStepError(
          result.error.issues[0]?.message ?? 'Please complete all address fields.',
        );
        return false;
      }
      if (!draft.addresses.some((a) => a.isPrimary)) {
        setDraft((prev) => ({
          ...prev,
          addresses: prev.addresses.map((a, i) => ({ ...a, isPrimary: i === 0 })),
        }));
      }
      return true;
    }

    if (step === 4) {
      const result = contactStep4Schema.safeParse({
        licenseNumber: draft.licenseNumber,
        licenseState: draft.licenseState,
        licenseExpirationDate: draft.licenseExpirationDate,
        medicalCertExpirationDate: draft.medicalCertExpirationDate,
        emergencyContactName: draft.emergencyContactName,
        emergencyContactPhone: draft.emergencyContactPhone,
      });
      if (!result.success) {
        setStepError(
          result.error.issues[0]?.message ?? 'Please check compliance details.',
        );
        return false;
      }
      return true;
    }

    return true;
  };

  const handleGoToStep = (target: ContactWizardStep) => {
    if (isSubmitting || target === currentStep) {
      return;
    }
    if (target < currentStep || validateStep(currentStep)) {
      setStepError(null);
      setCurrentStep(target);
    }
  };

  const handleNextStep = () => {
    if (currentStep < 5 && validateStep(currentStep)) {
      setStepError(null);
      setCurrentStep((prev) => (prev + 1) as ContactWizardStep);
    }
  };

  const handlePreviousStep = () => {
    if (currentStep > 1) {
      setStepError(null);
      setCurrentStep((prev) => (prev - 1) as ContactWizardStep);
    }
  };

  const handleSave = async () => {
    for (const step of [1, 2, 3, 4] as const) {
      if (!validateStep(step)) {
        setCurrentStep(step);
        return;
      }
    }

    const parsed = contactUpsertSchema.safeParse(draft);
    if (!parsed.success) {
      setStepError(
        parsed.error.issues[0]?.message ?? 'Please review contact inputs.',
      );
      return;
    }

    const request = toContactUpsertRequest(parsed.data);
    await onSave(request);
  };

  const handleCancel = () => {
    if (isSubmitting) {
      return;
    }
    setCurrentStep(1);
    setStepError(null);
    onCancel();
  };

  // INV-006 inline VehicleDialog handlers
  const handleOpenInlineVehicle = () => {
    setInlineVehicleError(null);
    setIsInlineVehicleOpen(true);
  };

  const handleCloseInlineVehicle = () => {
    if (createVehicleMutation.isPending) {
      return;
    }
    setIsInlineVehicleOpen(false);
    setInlineVehicleError(null);
  };

  const handleInlineVehicleSaved = async (req: VehicleUpsertRequest) => {
    setInlineVehicleError(null);
    try {
      const created = await createVehicleMutation.mutateAsync(req);
      const garage = req.contactAddresses[0];
      const createdVehicle: VehicleDto = {
        id: created.id,
        unitNumber: req.unitNumber,
        vin: req.vin ?? null,
        make: req.make ?? null,
        model: req.model ?? null,
        year: req.year ?? null,
        licensePlate: req.licensePlate ?? null,
        licenseState: req.licenseState ?? null,
        type: req.type ?? null,
        status: req.status,
        primaryGarageAddress: garage
          ? [garage.addressLine1, garage.city, garage.state, garage.postalCode]
              .filter(Boolean)
              .join(', ')
          : null,
        assignedContacts: req.assignedContacts,
        contactAddresses: req.contactAddresses,
        contactPhones: [],
      };

      setAddedVehicles((prev) => [...prev, createdVehicle]);
      setDraft((prev) => ({
        ...prev,
        vehicleAssignments: [
          ...prev.vehicleAssignments,
          {
            vehicleId: createdVehicle.id,
            vehicleUnitNumber: createdVehicle.unitNumber,
            contactId: contact?.id ?? '',
            contactFullName:
              [prev.firstName, prev.lastName].filter(Boolean).join(' ') || null,
            associationRole:
              prev.contactType === 'Driver' ? 'Driver' : 'ResponsibleContact',
            isPrimary: true,
            assignedDate: new Date().toISOString(),
          },
        ],
      }));
      onVehicleCreated?.(createdVehicle);
      setIsInlineVehicleOpen(false);
    } catch (error) {
      setInlineVehicleError(
        error instanceof Error ? error.message : 'Failed to save vehicle.',
      );
    }
  };

  const displayName = [draft.firstName, draft.lastName]
    .map((part) => part.trim())
    .filter(Boolean)
    .join(' ');
  const dialogTitle = isEditMode
    ? `Edit Contact (${displayName || contact?.fullName || 'Contact'})`
    : 'Add New Contact';

  const stepperHeader = (
    <div className="wizard-stepper-container">
      <div className="wizard-track-wrapper">
        <div className="wizard-track-line" aria-hidden="true">
          <div className="wizard-track-progress" data-step={currentStep} />
        </div>
        <div
          className="wizard-steps-list"
          role="tablist"
          aria-label="Contact wizard steps"
        >
          {WIZARD_STEPS.map((step) => {
            const isActive = currentStep === step.number;
            const isCompleted = currentStep > step.number;
            return (
              <button
                key={step.number}
                id={`${dialogPrefix}-tab-${step.number}`}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-controls={`${dialogPrefix}-panel-${step.number}`}
                className={`wizard-step-node${
                  isActive ? ' active' : isCompleted ? ' completed' : ''
                }`}
                onClick={() => handleGoToStep(step.number)}
                disabled={isSubmitting}
              >
                <span className="step-circle" aria-hidden="true">
                  {isCompleted ? '✓' : step.number}
                </span>
                <span className="step-label">{step.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );

  const footer = (
    <>
      <div>
        {currentStep > 1 ? (
          <button
            type="button"
            className="btn btn-outline-secondary px-3 py-2 d-flex align-items-center gap-1"
            onClick={handlePreviousStep}
            disabled={isSubmitting}
          >
            <i className="bi bi-arrow-left" aria-hidden="true" /> Back
          </button>
        ) : null}
      </div>
      <div className="d-flex gap-2">
        <button
          type="button"
          className="btn btn-secondary px-3 py-2"
          onClick={handleCancel}
          disabled={isSubmitting}
        >
          Cancel
        </button>
        {currentStep < 5 ? (
          <button
            type="button"
            className="btn btn-primary px-4 py-2 d-flex align-items-center gap-1 shadow-sm"
            onClick={handleNextStep}
            disabled={isSubmitting}
          >
            <span>Next</span>
            <i className="bi bi-arrow-right" aria-hidden="true" />
          </button>
        ) : (
          <button
            type="button"
            className="btn btn-success px-4 py-2 d-flex align-items-center gap-1 shadow-sm"
            onClick={() => void handleSave()}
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
                <i className="bi bi-check2-circle" aria-hidden="true" />
                <span>{isEditMode ? 'Update Contact' : 'Save Contact'}</span>
              </>
            )}
          </button>
        )}
      </div>
    </>
  );

  return (
    <>
      <BaseDialog
        isOpen={isOpen}
        title={dialogTitle}
        subtitle="Follow the 5-step wizard to manage directory contact details and compliance."
        iconClass={isEditMode ? 'bi bi-person-gear' : 'bi bi-person-plus-fill'}
        size="xl"
        isSubmitting={isSubmitting}
        zIndexLevel={zIndexLevel}
        onClose={handleCancel}
        headerExtra={stepperHeader}
        footer={footer}
      >
        {errorMessage ? (
          <div
            className="alert alert-modern alert-modern-danger mb-3"
            role="alert"
          >
            <i
              className="bi bi-exclamation-triangle-fill fs-5"
              aria-hidden="true"
            />
            <div>{errorMessage}</div>
          </div>
        ) : null}

        {stepError ? (
          <div
            className="alert alert-warning-custom mb-3 d-flex align-items-center gap-2"
            role="alert"
          >
            <i
              className="bi bi-exclamation-circle-fill fs-5"
              aria-hidden="true"
            />
            <div>{stepError}</div>
          </div>
        ) : null}

        <div
          id={`${dialogPrefix}-panel-${currentStep}`}
          role="tabpanel"
          aria-labelledby={`${dialogPrefix}-tab-${currentStep}`}
          className="wizard-step-content animate-fade-in"
        >
          {currentStep === 1 ? (
            <StepIdentity
              draft={draft}
              isSubmitting={isSubmitting}
              onChangeField={handleFieldChange}
            />
          ) : currentStep === 2 ? (
            <StepPhones
              phones={draft.phones}
              isSubmitting={isSubmitting}
              onAddPhone={handleAddPhone}
              onRemovePhone={handleRemovePhone}
              onSetPrimaryPhone={handleSetPrimaryPhone}
              onUpdatePhone={handleUpdatePhone}
            />
          ) : currentStep === 3 ? (
            <StepAddressEmail
              addresses={draft.addresses}
              emails={draft.emails}
              isSubmitting={isSubmitting}
              onAddAddress={handleAddAddress}
              onRemoveAddress={handleRemoveAddress}
              onSetPrimaryAddress={handleSetPrimaryAddress}
              onUpdateAddress={handleUpdateAddress}
              onAddEmail={handleAddEmail}
              onRemoveEmail={handleRemoveEmail}
              onSetPrimaryEmail={handleSetPrimaryEmail}
              onUpdateEmail={handleUpdateEmail}
            />
          ) : currentStep === 4 ? (
            <StepCompliance
              draft={draft}
              isSubmitting={isSubmitting}
              onChangeField={handleFieldChange}
            />
          ) : (
            <StepReview
              draft={draft}
              availableVehicles={selectableVehicles}
              isInlineMode={isInlineMode}
              isSubmitting={isSubmitting}
              onChangeNotes={(notes) => handleFieldChange('notes', notes)}
              onOpenInlineVehicle={handleOpenInlineVehicle}
              onAssignExistingVehicle={handleAssignExistingVehicle}
              onRemoveVehicleAssignment={handleRemoveVehicleAssignment}
            />
          )}
        </div>
      </BaseDialog>

      {/* INV-006: Inline child VehicleDialog (depth-1 recursion guard via isInlineMode=true) */}
      {!isInlineMode && isInlineVehicleOpen ? (
        <VehicleDialog
          isOpen={isInlineVehicleOpen}
          availableContacts={inlineVehicleContacts}
          isInlineMode={true}
          zIndexLevel={2}
          isSubmitting={createVehicleMutation.isPending}
          errorMessage={inlineVehicleError}
          onSave={handleInlineVehicleSaved}
          onCancel={handleCloseInlineVehicle}
        />
      ) : null}
    </>
  );
}
