import { useEffect, useId, useState } from 'react';
import { useContactDetailQuery } from '@/api/contacts.api';
import { useReassignVehicleMutation } from '@/api/vehicles.api';
import { BaseDialog } from '@/components/BaseDialog';
import type {
  AssociationRole,
  ContactSummaryDto,
} from '@/types/contact.types';
import type { ReassignMode, VehicleDto } from '@/types/vehicle.types';
import {
  formatContactType,
  getCdlComplianceStatus,
  getInitials,
} from '@/utils/formatters';

export interface ReassignModalProps {
  isOpen: boolean;
  vehicle: VehicleDto | null;
  availableContacts: ContactSummaryDto[];
  onSaved: () => void;
  onCancel: () => void;
}

export function ReassignModal({
  isOpen,
  vehicle,
  availableContacts,
  onSaved,
  onCancel,
}: ReassignModalProps) {
  const fieldPrefix = useId();
  const contactSelectId = `${fieldPrefix}-contact`;
  const roleSelectId = `${fieldPrefix}-role`;
  const replacePrimaryId = `${fieldPrefix}-replace-primary`;
  const addSecondaryId = `${fieldPrefix}-add-secondary`;

  const [reassignMode, setReassignMode] =
    useState<ReassignMode>('ReplacePrimary');
  const [associationRole, setAssociationRole] =
    useState<AssociationRole>('Driver');
  const [selectedContactId, setSelectedContactId] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const reassignMutation = useReassignVehicleMutation();
  const isSubmitting = reassignMutation.isPending;

  const isDialogVisible = isOpen && Boolean(vehicle);

  const contactDetailQuery = useContactDetailQuery(
    selectedContactId,
    isDialogVisible && Boolean(selectedContactId),
  );

  useEffect(() => {
    if (isOpen && vehicle) {
      setReassignMode('ReplacePrimary');
      setAssociationRole('Driver');
      setSelectedContactId('');
      setErrorMessage(null);
    }
  }, [isOpen, vehicle]);

  if (!vehicle) {
    return null;
  }

  const handleCancel = () => {
    if (isSubmitting) {
      return;
    }
    setErrorMessage(null);
    onCancel();
  };

  const handleSubmit = async () => {
    if (!selectedContactId) {
      setErrorMessage('Please select a contact to assign.');
      return;
    }

    setErrorMessage(null);
    try {
      await reassignMutation.mutateAsync({
        id: vehicle.id,
        data: {
          newContactId: selectedContactId,
          associationRole,
          reassignMode,
        },
      });
      onSaved();
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Failed to reassign vehicle.',
      );
    }
  };

  const selectedContactDetail = selectedContactId
    ? contactDetailQuery.data ?? null
    : null;
  const cdlStatus = selectedContactDetail
    ? getCdlComplianceStatus(selectedContactDetail.licenseExpirationDate)
    : null;

  const footer = (
    <div className="d-flex justify-content-end gap-2 w-100">
      <button
        type="button"
        className="btn btn-outline-secondary px-4"
        onClick={handleCancel}
        disabled={isSubmitting}
      >
        Cancel
      </button>
      <button
        type="button"
        className="btn btn-primary d-flex align-items-center gap-2 px-4 shadow-sm"
        onClick={() => void handleSubmit()}
        disabled={isSubmitting || !selectedContactId}
      >
        {isSubmitting ? (
          <>
            <span
              className="spinner-border spinner-border-sm"
              role="status"
              aria-hidden="true"
            />
            <span>Reassigning...</span>
          </>
        ) : (
          <>
            <i className="bi bi-check-lg" aria-hidden="true" />
            <span>Confirm Reassignment</span>
          </>
        )}
      </button>
    </div>
  );

  return (
    <BaseDialog
      isOpen={isDialogVisible}
      title={`Reassign Vehicle (Unit ${vehicle.unitNumber})`}
      subtitle="Update primary driver assignment or add a co-driver / secondary contact."
      iconClass="bi bi-arrow-left-right"
      size="md"
      isSubmitting={isSubmitting}
      onClose={handleCancel}
      footer={footer}
    >
      {errorMessage ? (
        <div
          className="alert alert-modern alert-modern-danger mb-3"
          role="alert"
        >
          <i className="bi bi-exclamation-triangle-fill fs-5" aria-hidden="true" />
          <div>{errorMessage}</div>
        </div>
      ) : null}

      {/* Current Assignments Summary */}
      <div className="card bg-light border-0 rounded-3 p-3 mb-4">
        <div className="text-uppercase small text-muted fw-bold mb-2">
          Current Active Assignments
        </div>
        {vehicle.assignedContacts.length > 0 ? (
          <div className="d-flex flex-column gap-2">
            {vehicle.assignedContacts.map((assignment, index) => (
              <div
                key={assignment.id ?? `${assignment.contactId}-${index}`}
                className="d-flex align-items-center justify-content-between bg-white p-2 rounded border"
              >
                <div className="d-flex align-items-center gap-2">
                  <div className="avatar-circle-md" aria-hidden="true">
                    {getInitials(assignment.contactFullName ?? 'Driver', 'DR')}
                  </div>
                  <div>
                    <div className="fw-semibold text-dark small">
                      {assignment.contactFullName ?? 'Assigned Contact'}
                    </div>
                    <div className="text-muted extra-small">
                      {formatContactType(assignment.associationRole)}
                    </div>
                  </div>
                </div>
                <div>
                  {assignment.isPrimary ? (
                    <span className="badge bg-primary px-2 py-1 small">
                      Primary
                    </span>
                  ) : (
                    <span className="badge bg-secondary bg-opacity-10 text-secondary px-2 py-1 small">
                      Secondary
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-muted small fst-italic">
            No contacts currently assigned.
          </div>
        )}
      </div>

      {/* Reassignment Mode Selector */}
      <fieldset className="mb-4 border-0 p-0">
        <legend className="form-label-custom fw-semibold mb-2">
          Reassignment Mode <span className="required-star">*</span>
        </legend>
        <div className="row g-2">
          <div className="col-sm-6">
            <label
              htmlFor={replacePrimaryId}
              className={`card h-100 p-3 border reassign-mode-card d-flex flex-row align-items-start gap-2${
                reassignMode === 'ReplacePrimary'
                  ? ' border-primary bg-primary bg-opacity-10'
                  : ''
              }`}
            >
              <input
                id={replacePrimaryId}
                type="radio"
                name={`${fieldPrefix}-reassignMode`}
                value="ReplacePrimary"
                className="form-check-input mt-1 flex-shrink-0"
                checked={reassignMode === 'ReplacePrimary'}
                onChange={() => setReassignMode('ReplacePrimary')}
                disabled={isSubmitting}
              />
              <span className="d-block fw-bold small text-dark">
                Replace Primary
                <span className="d-block fw-normal text-muted extra-small mt-1">
                  Unassigns the current primary driver and assigns the new
                  contact as primary.
                </span>
              </span>
            </label>
          </div>
          <div className="col-sm-6">
            <label
              htmlFor={addSecondaryId}
              className={`card h-100 p-3 border reassign-mode-card d-flex flex-row align-items-start gap-2${
                reassignMode === 'AddSecondary'
                  ? ' border-primary bg-primary bg-opacity-10'
                  : ''
              }`}
            >
              <input
                id={addSecondaryId}
                type="radio"
                name={`${fieldPrefix}-reassignMode`}
                value="AddSecondary"
                className="form-check-input mt-1 flex-shrink-0"
                checked={reassignMode === 'AddSecondary'}
                onChange={() => setReassignMode('AddSecondary')}
                disabled={isSubmitting}
              />
              <span className="d-block fw-bold small text-dark">
                Add Secondary / Co-Driver
                <span className="d-block fw-normal text-muted extra-small mt-1">
                  Retains current primary driver and adds the new contact as a
                  secondary driver.
                </span>
              </span>
            </label>
          </div>
        </div>
      </fieldset>

      {/* Select New Contact */}
      <div className="mb-3">
        <label
          className="form-label-custom fw-semibold"
          htmlFor={contactSelectId}
        >
          Select Contact <span className="required-star">*</span>
        </label>
        <select
          id={contactSelectId}
          className="form-select-custom w-100"
          value={selectedContactId}
          onChange={(event) => {
            setSelectedContactId(event.target.value);
            setErrorMessage(null);
          }}
          disabled={isSubmitting}
        >
          <option value="">-- Choose a contact --</option>
          {availableContacts.map((contact) => (
            <option key={contact.id} value={contact.id}>
              {contact.fullName} ({contact.contactType})
              {contact.status !== 'Active' ? ` [${contact.status}]` : ''}
            </option>
          ))}
        </select>
      </div>

      {/* Selected Contact Compliance Card (INV-009) */}
      {selectedContactId && contactDetailQuery.isLoading ? (
        <div
          className="card p-3 mb-3 border rounded-3 bg-white text-muted small d-flex flex-row align-items-center gap-2"
          role="status"
        >
          <span
            className="spinner-border spinner-border-sm"
            aria-hidden="true"
          />
          <span>Checking CDL compliance status...</span>
        </div>
      ) : null}

      {selectedContactDetail && cdlStatus ? (
        <div className="card p-3 mb-3 border rounded-3 bg-white">
          <div className="d-flex align-items-center justify-content-between flex-wrap gap-2">
            <div>
              <div className="fw-semibold text-dark small">
                {selectedContactDetail.fullName}
              </div>
              <div className="text-muted extra-small">
                Type: {formatContactType(selectedContactDetail.contactType)}
                {selectedContactDetail.licenseNumber ? (
                  <span>
                    {' '}
                    • CDL: {selectedContactDetail.licenseNumber} (
                    {selectedContactDetail.licenseState ?? 'N/A'})
                  </span>
                ) : null}
              </div>
            </div>
            <div>
              {cdlStatus.status === 'expired' ? (
                <span
                  className="badge bg-danger d-inline-flex align-items-center gap-1"
                  title={`Driver CDL expired on ${cdlStatus.expirationDate ?? ''}`}
                >
                  <i
                    className="bi bi-exclamation-triangle-fill"
                    aria-hidden="true"
                  />
                  {cdlStatus.label}
                </span>
              ) : cdlStatus.status === 'expiring_soon' ? (
                <span
                  className="badge bg-warning text-dark d-inline-flex align-items-center gap-1"
                  title={`Driver CDL expires soon on ${cdlStatus.expirationDate ?? ''}`}
                >
                  <i className="bi bi-clock-history" aria-hidden="true" />
                  {cdlStatus.label}
                </span>
              ) : cdlStatus.status === 'valid' ? (
                <span className="badge bg-success bg-opacity-10 text-success border border-success border-opacity-25 d-inline-flex align-items-center gap-1">
                  <i className="bi bi-check-circle-fill" aria-hidden="true" />
                  {cdlStatus.label}
                </span>
              ) : (
                <span className="badge bg-light text-muted border">
                  {cdlStatus.label}
                </span>
              )}
            </div>
          </div>
        </div>
      ) : null}

      {/* Association Role */}
      <div className="mb-2">
        <label className="form-label-custom fw-semibold" htmlFor={roleSelectId}>
          Role
        </label>
        <select
          id={roleSelectId}
          className="form-select-custom w-100"
          value={associationRole}
          onChange={(event) =>
            setAssociationRole(event.target.value as AssociationRole)
          }
          disabled={isSubmitting}
        >
          <option value="Driver">Driver</option>
          <option value="ResponsibleContact">Responsible Contact</option>
        </select>
      </div>
    </BaseDialog>
  );
}
