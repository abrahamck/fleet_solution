import { useId } from 'react';
import type { ContactAddressDto, ContactEmailDto } from '@/types/contact.types';
import { normalizeUsState } from '@/utils/usStates';

export type EditableAddressField =
  | 'label'
  | 'addressLine1'
  | 'addressLine2'
  | 'addressLine3'
  | 'addressLine4'
  | 'city'
  | 'state'
  | 'postalCode';

export interface StepAddressEmailProps {
  addresses: ContactAddressDto[];
  emails: ContactEmailDto[];
  isSubmitting: boolean;
  onAddAddress: () => void;
  onRemoveAddress: (index: number) => void;
  onSetPrimaryAddress: (index: number) => void;
  onUpdateAddress: (index: number, field: EditableAddressField, value: string) => void;
  onAddEmail: () => void;
  onRemoveEmail: (index: number) => void;
  onSetPrimaryEmail: (index: number) => void;
  onUpdateEmail: (index: number, field: 'emailAddress' | 'label', value: string) => void;
}

const ADDRESS_LABELS = ['Home', 'Mailing', 'Garage', 'Billing', 'Office', 'Other'] as const;
const EMAIL_LABELS = ['Work', 'Personal', 'Billing'] as const;
const ADDRESS_LINES: ReadonlyArray<{
  field: 'addressLine1' | 'addressLine2' | 'addressLine3' | 'addressLine4';
  label: string;
  placeholder: string;
  required?: boolean;
}> = [
  { field: 'addressLine1', label: 'Street Address Line 1', placeholder: 'Street address or P.O. Box', required: true },
  { field: 'addressLine2', label: 'Address Line 2', placeholder: 'Apt, Suite, Unit, Bldg (optional)' },
  { field: 'addressLine3', label: 'Address Line 3', placeholder: 'Additional info, department, C/O (optional)' },
  { field: 'addressLine4', label: 'Address Line 4', placeholder: 'Gate code, sector, delivery notes (optional)' },
];

export function StepAddressEmail({
  addresses,
  emails,
  isSubmitting,
  onAddAddress,
  onRemoveAddress,
  onSetPrimaryAddress,
  onUpdateAddress,
  onAddEmail,
  onRemoveEmail,
  onSetPrimaryEmail,
  onUpdateEmail,
}: StepAddressEmailProps) {
  const idPrefix = useId();

  return (
    <div>
      <div className="d-flex justify-content-between align-items-center mb-3">
        <div>
          <div className="section-header-title">
            <i className="bi bi-geo-alt-fill text-primary" aria-hidden="true" />
            <span>Postal Addresses</span>
          </div>
          <p className="section-header-desc mb-0">At least one address is required (Invariant I-001).</p>
        </div>
        <button type="button" className="btn btn-sm btn-outline-primary rounded-pill px-3 py-1 d-flex align-items-center gap-1 shadow-2xs" onClick={onAddAddress} disabled={isSubmitting}>
          <i className="bi bi-plus-lg" aria-hidden="true" /> Add Address
        </button>
      </div>

      <div className="contact-points-list mb-4">
        {addresses.map((address, index) => {
          const base = `${idPrefix}-addr-${index}`;
          return (
            <div key={address.id ?? `address-${index}`} className={`repeatable-item-card${address.isPrimary ? ' is-primary' : ''}`}>
              <div className="repeatable-card-header">
                <div className="d-flex align-items-center gap-3">
                  <span className={`badge ${address.isPrimary ? 'bg-primary' : 'bg-secondary bg-opacity-10 text-secondary border'} px-2 py-1 rounded-pill`}>
                    Address #{index + 1}
                  </span>
                  <label className="form-switch-custom" htmlFor={`${base}-primary`}>
                    <input id={`${base}-primary`} type="checkbox" checked={address.isPrimary} onChange={() => onSetPrimaryAddress(index)} disabled={isSubmitting} />
                    <span className={`small fw-semibold ${address.isPrimary ? 'text-primary' : 'text-muted'}`}>
                      {address.isPrimary ? 'Primary Address' : 'Alternate'}
                    </span>
                  </label>
                </div>
                {addresses.length > 1 ? (
                  <button type="button" className="btn-trash-custom" onClick={() => onRemoveAddress(index)} disabled={isSubmitting} title="Delete Address" aria-label={`Delete Address #${index + 1}`}>
                    <i className="bi bi-trash" aria-hidden="true" />
                  </button>
                ) : null}
              </div>

              <div className="row g-3">
                <div className="col-md-4">
                  <label className="form-label-custom" htmlFor={`${base}-label`}>Address Type / Label</label>
                  <select id={`${base}-label`} className="form-select-custom" value={address.label ?? 'Home'} onChange={(e) => onUpdateAddress(index, 'label', e.target.value)} disabled={isSubmitting}>
                    {ADDRESS_LABELS.map((opt) => <option key={opt} value={opt}>{opt}</option>)}
                  </select>
                </div>

                {ADDRESS_LINES.map((line) => (
                  <div className="col-12" key={line.field}>
                    <label className="form-label-custom" htmlFor={`${base}-${line.field}`}>
                      {line.label}{line.required ? <span className="required-star"> *</span> : null}
                    </label>
                    <input id={`${base}-${line.field}`} type="text" className="form-control-custom" placeholder={line.placeholder} value={address[line.field] ?? ''} onChange={(e) => onUpdateAddress(index, line.field, e.target.value)} disabled={isSubmitting} />
                  </div>
                ))}

                <div className="col-md-5">
                  <label className="form-label-custom" htmlFor={`${base}-city`}>City <span className="required-star">*</span></label>
                  <input id={`${base}-city`} type="text" className="form-control-custom" placeholder="City" value={address.city ?? ''} onChange={(e) => onUpdateAddress(index, 'city', e.target.value)} disabled={isSubmitting} />
                </div>
                <div className="col-md-3">
                  <label className="form-label-custom" htmlFor={`${base}-state`}>State / Prov (2-letters) <span className="required-star">*</span></label>
                  <input
                    id={`${base}-state`}
                    type="text"
                    className="form-control-custom text-uppercase"
                    placeholder="e.g. TX"
                    value={address.state ?? ''}
                    onChange={(e) => onUpdateAddress(index, 'state', e.target.value)}
                    onBlur={(e) => {
                      const normalized = normalizeUsState(e.target.value);
                      if (normalized && normalized !== e.target.value) onUpdateAddress(index, 'state', normalized);
                    }}
                    disabled={isSubmitting}
                  />
                </div>
                <div className="col-md-4">
                  <label className="form-label-custom" htmlFor={`${base}-postal`}>Postal Code <span className="required-star">*</span></label>
                  <input id={`${base}-postal`} type="text" className="form-control-custom" placeholder="ZIP or Postal code" value={address.postalCode ?? ''} onChange={(e) => onUpdateAddress(index, 'postalCode', e.target.value)} disabled={isSubmitting} />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="d-flex justify-content-between align-items-center mb-3 pt-2 border-top">
        <div>
          <div className="section-header-title mt-2">
            <i className="bi bi-envelope-fill text-primary" aria-hidden="true" />
            <span>Email Addresses (Optional)</span>
          </div>
          <p className="section-header-desc mb-0">Add work, personal, or billing email contacts.</p>
        </div>
        <button type="button" className="btn btn-sm btn-outline-primary rounded-pill px-3 py-1 d-flex align-items-center gap-1 shadow-2xs mt-2" onClick={onAddEmail} disabled={isSubmitting}>
          <i className="bi bi-plus-lg" aria-hidden="true" /> Add Email
        </button>
      </div>

      <div className="contact-points-list">
        {emails.length === 0 ? (
          <div className="empty-card-state">
            <i className="bi bi-envelope-open empty-card-icon" aria-hidden="true" />
            <div className="fw-semibold text-dark">No email addresses added</div>
            <div className="small text-muted mt-1">Email addresses are optional. Click &ldquo;+ Add Email&rdquo; to add one.</div>
          </div>
        ) : null}

        {emails.map((email, index) => {
          const base = `${idPrefix}-email-${index}`;
          return (
            <div key={email.id ?? `email-${index}`} className={`repeatable-item-card${email.isPrimary ? ' is-primary' : ''}`}>
              <div className="repeatable-card-header">
                <div className="d-flex align-items-center gap-3">
                  <span className={`badge ${email.isPrimary ? 'bg-primary' : 'bg-secondary bg-opacity-10 text-secondary border'} px-2 py-1 rounded-pill`}>
                    Email #{index + 1}
                  </span>
                  <label className="form-switch-custom" htmlFor={`${base}-primary`}>
                    <input id={`${base}-primary`} type="checkbox" checked={email.isPrimary} onChange={() => onSetPrimaryEmail(index)} disabled={isSubmitting} />
                    <span className={`small fw-semibold ${email.isPrimary ? 'text-primary' : 'text-muted'}`}>
                      {email.isPrimary ? 'Primary Email' : 'Secondary'}
                    </span>
                  </label>
                </div>
                <button type="button" className="btn-trash-custom" onClick={() => onRemoveEmail(index)} disabled={isSubmitting} title="Delete Email" aria-label={`Delete Email #${index + 1}`}>
                  <i className="bi bi-trash" aria-hidden="true" />
                </button>
              </div>
              <div className="row g-3">
                <div className="col-md-7">
                  <label className="form-label-custom" htmlFor={`${base}-address`}>Email Address <span className="required-star">*</span></label>
                  <input id={`${base}-address`} type="email" className="form-control-custom" placeholder="e.g. driver@example.com" value={email.emailAddress} onChange={(e) => onUpdateEmail(index, 'emailAddress', e.target.value)} disabled={isSubmitting} />
                </div>
                <div className="col-md-5">
                  <label className="form-label-custom" htmlFor={`${base}-label`}>Label</label>
                  <select id={`${base}-label`} className="form-select-custom" value={email.label ?? 'Work'} onChange={(e) => onUpdateEmail(index, 'label', e.target.value)} disabled={isSubmitting}>
                    {EMAIL_LABELS.map((opt) => <option key={opt} value={opt}>{opt}</option>)}
                  </select>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
