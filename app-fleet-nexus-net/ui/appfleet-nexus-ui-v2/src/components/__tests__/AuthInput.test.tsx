import { render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { describe, expect, it } from 'vitest';
import { AuthInput } from '@/components/AuthInput';

describe('AuthInput (A3-001 to A3-004)', () => {
  it('associates explicit label with input via id or generated fallback and passes through native attributes', () => {
    const { rerender } = render(
      <AuthInput
        id="login-email"
        label="Email Address"
        title="Sign In"
        iconClass="bi bi-envelope"
        type="email"
        autoComplete="username email"
        inputMode="email"
        autoCapitalize="none"
        autoCorrect="off"
        placeholder="you@company.com"
      />,
    );

    const input = screen.getByLabelText('Email Address');
    expect(input).toHaveAttribute('id', 'login-email');
    expect(input).toHaveAttribute('type', 'email');
    expect(input).toHaveAttribute('autocomplete', 'username email');
    expect(input).toHaveAttribute('inputmode', 'email');
    expect(input).toHaveAttribute('autocapitalize', 'none');
    expect(input).toHaveAttribute('autocorrect', 'off');
    expect(input).toHaveAttribute('aria-invalid', 'false');
    expect(input).not.toHaveAttribute('aria-describedby');
    expect(input).toHaveClass('auth-input');
    expect(input).not.toHaveClass('auth-input-error');
    expect(screen.getByRole('heading', { name: 'Sign In' })).toBeInTheDocument();

    // Auto-generated useId() fallback when id is omitted
    rerender(<AuthInput label="First Name" autoComplete="given-name" />);
    const autoIdInput = screen.getByLabelText('First Name');
    expect(autoIdInput.id).toBeTruthy();
    expect(autoIdInput).toHaveAttribute('autocomplete', 'given-name');
  });

  it('renders non-color error cue, aria-invalid, aria-describedby, and role="alert" when error is present', () => {
    render(
      <AuthInput
        id="signup-password"
        label="Password"
        type="password"
        autoComplete="new-password"
        error="Password must be at least 6 characters"
      />,
    );

    const input = screen.getByLabelText('Password');
    const alert = screen.getByRole('alert');

    expect(input).toHaveClass('auth-input', 'auth-input-error');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAttribute('aria-describedby', 'signup-password-error');
    expect(alert).toHaveAttribute('id', 'signup-password-error');
    expect(alert).toHaveClass('auth-validation-msg');
    expect(alert).toHaveTextContent('Password must be at least 6 characters');

    const errorIcon = alert.querySelector('i.bi-exclamation-circle-fill');
    expect(errorIcon).not.toBeNull();
    expect(errorIcon).toHaveAttribute('aria-hidden', 'true');
  });

  it('forwards ref to the underlying HTMLInputElement', () => {
    const inputRef = createRef<HTMLInputElement>();
    render(<AuthInput ref={inputRef} label="Unit Code" />);

    expect(inputRef.current).toBeInstanceOf(HTMLInputElement);
    inputRef.current?.focus();
    expect(document.activeElement).toBe(inputRef.current);
  });
});
