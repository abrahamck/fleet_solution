import { useId } from 'react';
import { normalizeUsState } from '@/utils/usStates';
import type { ContactWizardDraft } from './ContactDialog';

export interface StepComplianceProps {
  draft: ContactWizardDraft;
  isSubmitting: boolean;
  onChangeField: <K extends keyof ContactWizardDraft>(
    field: K,
    value: ContactWizardDraft[K],
  ) => void;
}

export function StepCompliance({
  draft,
  isSubmitting,
  onChangeField,
}: StepComplianceProps) {
  const idPrefix = useId();

  return (
    <div>
      <div className="section-header-title">
        <i className="bi bi-shield-check text-primary" aria-hidden="true" />
        <span>Step 4: Driver Compliance &amp; Emergency</span>
      </div>
      <p className="section-header-desc">
        Record driver licensing, medical certifications, and emergency contact
        details.
      </p>

      {/* Driver's License & Medical Certification Card */}
      <div className="review-section-card mb-3">
        <div className="d-flex align-items-center gap-2 mb-3">
          <i
            className="bi bi-card-heading text-primary fs-5"
            aria-hidden="true"
          />
          <h3 className="h6 fw-bold text-dark mb-0">
            Driver&apos;s License &amp; Medical Certification
          </h3>
        </div>

        <div className="row g-3">
          <div className="col-md-6">
            <label
              className="form-label-custom"
              htmlFor={`${idPrefix}-license-number`}
            >
              License Number
            </label>
            <input
              id={`${idPrefix}-license-number`}
              type="text"
              className="form-control-custom"
              placeholder="e.g. DL-8839201"
              value={draft.licenseNumber}
              onChange={(event) =>
                onChangeField('licenseNumber', event.target.value)
              }
              disabled={isSubmitting}
            />
          </div>

          <div className="col-md-6">
            <label
              className="form-label-custom"
              htmlFor={`${idPrefix}-license-state`}
            >
              License State (2-letters)
            </label>
            <input
              id={`${idPrefix}-license-state`}
              type="text"
              className="form-control-custom text-uppercase"
              placeholder="e.g. TX"
              value={draft.licenseState}
              onChange={(event) =>
                onChangeField('licenseState', event.target.value)
              }
              onBlur={(event) => {
                const normalized = normalizeUsState(event.target.value);
                if (normalized && normalized !== event.target.value) {
                  onChangeField('licenseState', normalized);
                }
              }}
              disabled={isSubmitting}
            />
          </div>

          <div className="col-md-6">
            <label
              className="form-label-custom"
              htmlFor={`${idPrefix}-license-exp`}
            >
              License Expiration Date
            </label>
            <input
              id={`${idPrefix}-license-exp`}
              type="date"
              className="form-control-custom"
              value={draft.licenseExpirationDate}
              onChange={(event) =>
                onChangeField('licenseExpirationDate', event.target.value)
              }
              disabled={isSubmitting}
            />
          </div>

          <div className="col-md-6">
            <label
              className="form-label-custom"
              htmlFor={`${idPrefix}-med-exp`}
            >
              DOT Medical Card Expiration Date
            </label>
            <input
              id={`${idPrefix}-med-exp`}
              type="date"
              className="form-control-custom"
              value={draft.medicalCertExpirationDate}
              onChange={(event) =>
                onChangeField('medicalCertExpirationDate', event.target.value)
              }
              disabled={isSubmitting}
            />
          </div>
        </div>
      </div>

      {/* Emergency Contact Information Card */}
      <div className="review-section-card">
        <div className="d-flex align-items-center gap-2 mb-3">
          <i
            className="bi bi-heart-pulse text-danger fs-5"
            aria-hidden="true"
          />
          <h3 className="h6 fw-bold text-dark mb-0">
            Emergency Contact Information
          </h3>
        </div>

        <div className="row g-3">
          <div className="col-md-6">
            <label
              className="form-label-custom"
              htmlFor={`${idPrefix}-emergency-name`}
            >
              Emergency Contact Name &amp; Relationship
            </label>
            <input
              id={`${idPrefix}-emergency-name`}
              type="text"
              className="form-control-custom"
              placeholder="e.g. Mary Doe (Spouse)"
              value={draft.emergencyContactName}
              onChange={(event) =>
                onChangeField('emergencyContactName', event.target.value)
              }
              disabled={isSubmitting}
            />
          </div>

          <div className="col-md-6">
            <label
              className="form-label-custom"
              htmlFor={`${idPrefix}-emergency-phone`}
            >
              Emergency Contact Phone
            </label>
            <input
              id={`${idPrefix}-emergency-phone`}
              type="tel"
              className="form-control-custom"
              placeholder="e.g. (555) 987-6543"
              value={draft.emergencyContactPhone}
              onChange={(event) =>
                onChangeField('emergencyContactPhone', event.target.value)
              }
              disabled={isSubmitting}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
