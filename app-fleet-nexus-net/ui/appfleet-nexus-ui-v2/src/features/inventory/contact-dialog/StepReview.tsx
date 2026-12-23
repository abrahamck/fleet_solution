import { useId } from 'react';
import type { VehicleDto } from '@/types/vehicle.types';
import { formatContactType, getInitials } from '@/utils/formatters';
import type { ContactWizardDraft } from './ContactDialog';

export interface StepReviewProps {
  draft: ContactWizardDraft;
  availableVehicles: VehicleDto[];
  isInlineMode: boolean;
  isSubmitting: boolean;
  onChangeNotes: (notes: string) => void;
  onOpenInlineVehicle: () => void;
  onAssignExistingVehicle: (vehicleId: string) => void;
  onRemoveVehicleAssignment: (index: number) => void;
}

export function StepReview({
  draft,
  availableVehicles,
  isInlineMode,
  isSubmitting,
  onChangeNotes,
  onOpenInlineVehicle,
  onAssignExistingVehicle,
  onRemoveVehicleAssignment,
}: StepReviewProps) {
  const idPrefix = useId();
  const fullName = [draft.firstName, draft.middleName, draft.lastName]
    .map((part) => part.trim())
    .filter(Boolean)
    .join(' ');
  const primaryPhone =
    draft.phones.find((p) => p.isPrimary)?.phoneNumber || draft.phones[0]?.phoneNumber || 'None';
  const nonEmptyEmails = draft.emails.filter((e) => e.emailAddress.trim().length > 0);
  const primaryEmail =
    nonEmptyEmails.find((e) => e.isPrimary)?.emailAddress || nonEmptyEmails[0]?.emailAddress || 'None';
  const primaryAddress = draft.addresses.find((a) => a.isPrimary) ?? draft.addresses[0] ?? null;
  const extraAddrLines = primaryAddress
    ? [primaryAddress.addressLine2, primaryAddress.addressLine3, primaryAddress.addressLine4].filter(
        (line): line is string => Boolean(line && line.trim()),
      )
    : [];
  const assignedIds = new Set(draft.vehicleAssignments.map((va) => va.vehicleId).filter(Boolean));
  const unassignedVehicles = availableVehicles.filter((v) => !assignedIds.has(v.id));

  return (
    <div>
      <div className="section-header-title">
        <i className="bi bi-card-checklist text-primary" aria-hidden="true" />
        <span>Step 5: Notes &amp; Summary Review</span>
      </div>
      <p className="section-header-desc">Review profile details before saving to the directory.</p>

      <div className="mb-4">
        <label className="form-label-custom" htmlFor={`${idPrefix}-notes`}>Operational Notes (Optional)</label>
        <textarea
          id={`${idPrefix}-notes`}
          className="form-control-custom"
          rows={3}
          placeholder="Enter any relevant internal notes, certifications, shift preferences, or restrictions..."
          value={draft.notes}
          onChange={(e) => onChangeNotes(e.target.value)}
          disabled={isSubmitting}
        />
      </div>

      <div className="review-profile-header">
        <div className="review-avatar" aria-hidden="true">
          {getInitials(`${draft.firstName} ${draft.lastName}`, 'CN')}
        </div>
        <div className="flex-grow-1">
          <div className="d-flex align-items-center gap-2 flex-wrap mb-1">
            <h3 className="h5 fw-bold mb-0 text-white">{fullName || 'New Contact'}</h3>
            <span className="badge bg-primary px-2 py-1">{formatContactType(draft.contactType)}</span>
            <span className={`badge ${draft.status === 'Active' ? 'badge-brand-green' : 'bg-secondary'} px-2 py-1`}>
              {draft.status}
            </span>
          </div>
          <div className="text-white-50 small">
            {draft.jobTitle.trim() ? draft.jobTitle : 'No title specified'}
            {draft.uniqueId.trim() ? <span className="ms-2">· ID: {draft.uniqueId.trim()}</span> : null}
          </div>
        </div>
      </div>

      <div className="row g-3">
        <div className="col-md-6">
          <div className="review-section-card h-100 mb-0">
            <div className="d-flex align-items-center gap-2 mb-2">
              <i className="bi bi-telephone text-primary" aria-hidden="true" />
              <span className="fw-bold small text-dark">Primary Contact Channels</span>
            </div>
            <div className="d-flex flex-column gap-2">
              <div className="review-grid-tile">
                <div className="review-label">Primary Phone</div>
                <div className="review-value text-primary">{primaryPhone}</div>
              </div>
              <div className="review-grid-tile">
                <div className="review-label">Primary Email</div>
                <div className="review-value">{primaryEmail}</div>
              </div>
            </div>
          </div>
        </div>

        <div className="col-md-6">
          <div className="review-section-card h-100 mb-0">
            <div className="d-flex align-items-center gap-2 mb-2">
              <i className="bi bi-geo-alt text-primary" aria-hidden="true" />
              <span className="fw-bold small text-dark">Primary Postal Address</span>
            </div>
            <div className="review-grid-tile h-auto">
              <div className="review-label">{primaryAddress?.label ?? 'Address'}</div>
              {primaryAddress && primaryAddress.addressLine1?.trim() ? (
                <>
                  <div className="review-value">{primaryAddress.addressLine1}</div>
                  {extraAddrLines.map((line, i) => <div key={`${line}-${i}`} className="small text-muted">{line}</div>)}
                  <div className="small text-muted">{primaryAddress.city}, {primaryAddress.state} {primaryAddress.postalCode}</div>
                </>
              ) : (
                <div className="text-muted small">None specified</div>
              )}
            </div>
          </div>
        </div>

        {draft.licenseNumber.trim() || draft.emergencyContactName.trim() ? (
          <div className="col-12">
            <div className="review-section-card mb-0">
              <div className="d-flex align-items-center gap-2 mb-2">
                <i className="bi bi-shield-check text-primary" aria-hidden="true" />
                <span className="fw-bold small text-dark">Compliance &amp; Emergency</span>
              </div>
              <div className="row g-2">
                {draft.licenseNumber.trim() ? (
                  <div className="col-md-6">
                    <div className="review-grid-tile">
                      <div className="review-label">Driver&apos;s License</div>
                      <div className="review-value">
                        {draft.licenseNumber}{draft.licenseState.trim() ? ` (${draft.licenseState.trim().toUpperCase()})` : ''}
                      </div>
                      {draft.licenseExpirationDate ? <div className="extra-small text-muted">Expires: {draft.licenseExpirationDate}</div> : null}
                    </div>
                  </div>
                ) : null}
                {draft.emergencyContactName.trim() ? (
                  <div className="col-md-6">
                    <div className="review-grid-tile">
                      <div className="review-label">Emergency Contact</div>
                      <div className="review-value">{draft.emergencyContactName}</div>
                      {draft.emergencyContactPhone.trim() ? <div className="extra-small text-muted">Phone: {draft.emergencyContactPhone}</div> : null}
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        ) : null}

        <div className="col-12">
          <div className="review-section-card mb-0">
            <div className="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-2">
              <div className="d-flex align-items-center gap-2">
                <i className="bi bi-truck text-primary" aria-hidden="true" />
                <span className="fw-bold small text-dark">Vehicle Assignments</span>
              </div>
              {!isInlineMode ? (
                <button type="button" className="btn btn-outline-primary btn-sm d-inline-flex align-items-center gap-1 shadow-2xs" onClick={onOpenInlineVehicle} disabled={isSubmitting} title="Create a new vehicle inline">
                  <i className="bi bi-truck" aria-hidden="true" /> + Add New Vehicle
                </button>
              ) : null}
            </div>

            {unassignedVehicles.length > 0 ? (
              <div className="mb-2">
                <label className="visually-hidden" htmlFor={`${idPrefix}-assign-vehicle`}>Assign existing vehicle</label>
                <select id={`${idPrefix}-assign-vehicle`} className="form-select-custom" value="" onChange={(e) => { if (e.target.value) onAssignExistingVehicle(e.target.value); }} disabled={isSubmitting}>
                  <option value="">Assign existing vehicle...</option>
                  {unassignedVehicles.map((v) => (
                    <option key={v.id} value={v.id}>Unit {v.unitNumber}{v.make ? ` — ${v.make}` : ''}{v.model ? ` ${v.model}` : ''}</option>
                  ))}
                </select>
              </div>
            ) : null}

            {draft.vehicleAssignments.length > 0 ? (
              <div className="d-flex flex-wrap gap-2">
                {draft.vehicleAssignments.map((va, index) => (
                  <span key={va.id ?? `${va.vehicleId ?? 'v'}-${index}`} className="badge bg-light text-dark border p-2 d-inline-flex align-items-center gap-2">
                    <i className="bi bi-truck text-primary" aria-hidden="true" />
                    <span>Unit {va.vehicleUnitNumber ?? va.vehicleId} ({formatContactType(va.associationRole)})</span>
                    <button type="button" className="btn-close btn-close-sm" aria-label={`Remove Unit ${va.vehicleUnitNumber ?? va.vehicleId}`} onClick={() => onRemoveVehicleAssignment(index)} disabled={isSubmitting} />
                  </span>
                ))}
              </div>
            ) : (
              <div className="text-muted small">No vehicles assigned to this contact yet.</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
