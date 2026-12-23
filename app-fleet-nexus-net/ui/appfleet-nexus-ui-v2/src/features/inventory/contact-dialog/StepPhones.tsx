import { useId } from 'react';
import type { ContactPhoneDto } from '@/types/contact.types';

export interface StepPhonesProps {
  phones: ContactPhoneDto[];
  isSubmitting: boolean;
  onAddPhone: () => void;
  onRemovePhone: (index: number) => void;
  onSetPrimaryPhone: (index: number) => void;
  onUpdatePhone: (
    index: number,
    field: 'phoneNumber' | 'label',
    value: string,
  ) => void;
}

export function StepPhones({
  phones,
  isSubmitting,
  onAddPhone,
  onRemovePhone,
  onSetPrimaryPhone,
  onUpdatePhone,
}: StepPhonesProps) {
  const idPrefix = useId();

  return (
    <div>
      <div className="d-flex justify-content-between align-items-center mb-3">
        <div>
          <div className="section-header-title">
            <i
              className="bi bi-telephone-fill text-primary"
              aria-hidden="true"
            />
            <span>Step 2: Phone Numbers</span>
          </div>
          <p className="section-header-desc mb-0">
            At least one phone number is required (Invariant I-001).
          </p>
        </div>
        <button
          type="button"
          className="btn btn-sm btn-outline-primary rounded-pill px-3 py-1 d-flex align-items-center gap-1 shadow-2xs"
          onClick={onAddPhone}
          disabled={isSubmitting}
        >
          <i className="bi bi-plus-lg" aria-hidden="true" /> Add Phone
        </button>
      </div>

      <div className="contact-points-list">
        {phones.map((phone, index) => {
          const primaryId = `${idPrefix}-phone-primary-${index}`;
          const numberId = `${idPrefix}-phone-number-${index}`;
          const labelId = `${idPrefix}-phone-label-${index}`;

          return (
            <div
              key={phone.id ?? `phone-${index}`}
              className={`repeatable-item-card${phone.isPrimary ? ' is-primary' : ''}`}
            >
              <div className="repeatable-card-header">
                <div className="d-flex align-items-center gap-3">
                  <span
                    className={`badge ${
                      phone.isPrimary
                        ? 'bg-primary'
                        : 'bg-secondary bg-opacity-10 text-secondary border'
                    } px-2 py-1 rounded-pill`}
                  >
                    Phone #{index + 1}
                  </span>
                  <label className="form-switch-custom" htmlFor={primaryId}>
                    <input
                      id={primaryId}
                      type="checkbox"
                      checked={phone.isPrimary}
                      onChange={() => onSetPrimaryPhone(index)}
                      disabled={isSubmitting}
                    />
                    <span
                      className={`small fw-semibold ${
                        phone.isPrimary ? 'text-primary' : 'text-muted'
                      }`}
                    >
                      {phone.isPrimary ? 'Primary Number' : 'Alternate'}
                    </span>
                  </label>
                </div>
                {phones.length > 1 ? (
                  <button
                    type="button"
                    className="btn-trash-custom"
                    onClick={() => onRemovePhone(index)}
                    disabled={isSubmitting}
                    title="Delete Phone"
                    aria-label={`Delete Phone #${index + 1}`}
                  >
                    <i className="bi bi-trash" aria-hidden="true" />
                  </button>
                ) : null}
              </div>

              <div className="row g-3">
                <div className="col-md-7">
                  <label className="form-label-custom" htmlFor={numberId}>
                    Phone Number <span className="required-star">*</span>
                  </label>
                  <input
                    id={numberId}
                    type="tel"
                    className="form-control-custom"
                    placeholder="e.g. (555) 123-4567"
                    value={phone.phoneNumber}
                    onChange={(event) =>
                      onUpdatePhone(index, 'phoneNumber', event.target.value)
                    }
                    disabled={isSubmitting}
                  />
                </div>
                <div className="col-md-5">
                  <label className="form-label-custom" htmlFor={labelId}>
                    Label
                  </label>
                  <select
                    id={labelId}
                    className="form-select-custom"
                    value={phone.label ?? 'Mobile'}
                    onChange={(event) =>
                      onUpdatePhone(index, 'label', event.target.value)
                    }
                    disabled={isSubmitting}
                  >
                    <option value="Mobile">Mobile</option>
                    <option value="Work">Work</option>
                    <option value="Primary">Primary</option>
                    <option value="Emergency">Emergency</option>
                    <option value="Home">Home</option>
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
