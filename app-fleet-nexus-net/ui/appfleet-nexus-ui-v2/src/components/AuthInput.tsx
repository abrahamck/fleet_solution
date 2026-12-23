import {
  forwardRef,
  useId,
  type ComponentPropsWithoutRef,
} from 'react';

export interface AuthInputProps
  extends Omit<ComponentPropsWithoutRef<'input'>, 'title'> {
  label?: string;
  title?: string;
  iconClass?: string;
  error?: string;
}

/**
 * Accessible form input primitive for authentication flows.
 * Resolves A3-001 (focus-visible), A3-002 (non-color error cue),
 * A3-003 (autoComplete pass-through), and A3-004 (AA error contrast).
 */
export const AuthInput = forwardRef<HTMLInputElement, AuthInputProps>(
  function AuthInput(
    {
      id,
      label,
      title,
      iconClass,
      error,
      type = 'text',
      className,
      'aria-describedby': ariaDescribedBy,
      ...rest
    },
    ref,
  ) {
    const generatedId = useId();
    const inputId = id ?? generatedId;
    const errorId = `${inputId}-error`;
    const hasError = Boolean(error && error.trim().length > 0);

    const inputClassName = [
      'auth-input',
      hasError ? 'auth-input-error' : '',
      className ?? '',
    ]
      .filter(Boolean)
      .join(' ');

    const describedBy =
      [ariaDescribedBy, hasError ? errorId : undefined]
        .filter(Boolean)
        .join(' ') || undefined;

    return (
      <div className="auth-input-group">
        {title ? <h5 className="fw-bold text-dark mb-1">{title}</h5> : null}
        {label ? (
          <label htmlFor={inputId} className="auth-input-label">
            {label}
          </label>
        ) : null}
        <div className="auth-input-control-wrap">
          <input
            ref={ref}
            id={inputId}
            type={type}
            className={inputClassName}
            aria-invalid={hasError}
            aria-describedby={describedBy}
            {...rest}
          />
          {iconClass ? (
            <i className={`auth-input-icon ${iconClass}`} aria-hidden="true" />
          ) : null}
        </div>
        {hasError ? (
          <span id={errorId} role="alert" className="auth-validation-msg">
            <i
              className="bi bi-exclamation-circle-fill me-1"
              aria-hidden="true"
            />
            {error}
          </span>
        ) : null}
      </div>
    );
  },
);

AuthInput.displayName = 'AuthInput';
