import { useId } from 'react';
import type { ContactWizardDraft } from './ContactDialog';

export interface StepIdentityProps {
  draft: ContactWizardDraft;
  isSubmitting: boolean;
  onChangeField: <K extends keyof ContactWizardDraft>(
    field: K,
    value: ContactWizardDraft[K],
  ) => void;
}

export function StepIdentity({
  draft,
  isSubmitting,
  onChangeField,
}: StepIdentityProps) {
  const idPrefix = useId();

  return (
    <div>
      <div className="section-header-title">
        <i className="bi bi-person-vcard text-primary" aria-hidden="true" />
        <span>Step 1: Contact Identity</span>
      </div>
      <p className="section-header-desc">
        Enter core identity information and system classification.
      </p>

      <div className="row g-3">
        <div className="col-md-4">
          <label
            className="form-label-custom"
            htmlFor={`${idPrefix}-contact-type`}
          >
            Contact Type <span className="required-star">*</span>
          </label>
          <select
            id={`${idPrefix}-contact-type`}
            className="form-select-custom"
            value={draft.contactType}
            onChange={(event) =>
              onChangeField('contactType', event.target.value)
            }
            disabled={isSubmitting}
          >
            <option value="Driver">Driver</option>
            <option value="FleetManager">Fleet Manager</option>
            <option value="Dispatcher">Dispatcher</option>
            <option value="Vendor">Vendor</option>
            <option value="Customer">Customer</option>
            <option value="Other">Other</option>
          </select>
        </div>

        <div className="col-md-4">
          <label className="form-label-custom" htmlFor={`${idPrefix}-status`}>
            Status <span className="required-star">*</span>
          </label>
          <select
            id={`${idPrefix}-status`}
            className="form-select-custom"
            value={draft.status}
            onChange={(event) => onChangeField('status', event.target.value)}
            disabled={isSubmitting}
          >
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
          </select>
        </div>

        <div className="col-md-4">
          <label
            className="form-label-custom"
            htmlFor={`${idPrefix}-unique-id`}
          >
            Unique ID / Employee #
          </label>
          <input
            id={`${idPrefix}-unique-id`}
            type="text"
            className="form-control-custom"
            placeholder="e.g. EMP-1042"
            value={draft.uniqueId}
            onChange={(event) => onChangeField('uniqueId', event.target.value)}
            disabled={isSubmitting}
          />
        </div>

        <div className="col-md-4">
          <label
            className="form-label-custom"
            htmlFor={`${idPrefix}-first-name`}
          >
            First Name <span className="required-star">*</span>
          </label>
          <input
            id={`${idPrefix}-first-name`}
            type="text"
            className="form-control-custom"
            placeholder="First name"
            value={draft.firstName}
            onChange={(event) => onChangeField('firstName', event.target.value)}
            disabled={isSubmitting}
            required
          />
        </div>

        <div className="col-md-4">
          <label
            className="form-label-custom"
            htmlFor={`${idPrefix}-middle-name`}
          >
            Middle Name
          </label>
          <input
            id={`${idPrefix}-middle-name`}
            type="text"
            className="form-control-custom"
            placeholder="Middle name (optional)"
            value={draft.middleName}
            onChange={(event) =>
              onChangeField('middleName', event.target.value)
            }
            disabled={isSubmitting}
          />
        </div>

        <div className="col-md-4">
          <label
            className="form-label-custom"
            htmlFor={`${idPrefix}-last-name`}
          >
            Last Name <span className="required-star">*</span>
          </label>
          <input
            id={`${idPrefix}-last-name`}
            type="text"
            className="form-control-custom"
            placeholder="Last name"
            value={draft.lastName}
            onChange={(event) => onChangeField('lastName', event.target.value)}
            disabled={isSubmitting}
            required
          />
        </div>

        <div className="col-md-12">
          <label
            className="form-label-custom"
            htmlFor={`${idPrefix}-job-title`}
          >
            Job Title / Role
          </label>
          <input
            id={`${idPrefix}-job-title`}
            type="text"
            className="form-control-custom"
            placeholder="e.g. Senior Heavy Duty Driver, Fleet Operations Lead"
            value={draft.jobTitle}
            onChange={(event) => onChangeField('jobTitle', event.target.value)}
            disabled={isSubmitting}
          />
        </div>
      </div>
    </div>
  );
}
