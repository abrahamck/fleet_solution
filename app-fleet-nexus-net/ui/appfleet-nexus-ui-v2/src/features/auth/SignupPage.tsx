import { Fragment, useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ApiError } from '@/api/client';
import { useAuth } from '@/auth/AuthContext';
import { AuthInput } from '@/components/AuthInput';
import {
  signupSchema,
  signupStep1Schema,
  signupStep2Schema,
  signupStep3Schema,
  signupStep4Schema,
  signupStep5Schema,
} from '@/schemas/auth.schema';

const SIGNUP_STATE_STORAGE_KEY = 'signup_state';
const TOTAL_STEPS = 5;

type SignupStep = 1 | 2 | 3 | 4 | 5;

interface StoredSignupState {
  CurrentStep: number;
  Email: string;
  FirstName: string;
  LastName: string;
}

interface InitialSignupState {
  currentStep: SignupStep;
  email: string;
  firstName: string;
  lastName: string;
}

function clampStep(step: unknown): SignupStep {
  if (typeof step === 'number' && Number.isInteger(step)) {
    if (step >= 1 && step <= TOTAL_STEPS) {
      return step as SignupStep;
    }
  }
  return 1;
}

function readStoredSignupState(): InitialSignupState {
  const fallback: InitialSignupState = {
    currentStep: 1,
    email: '',
    firstName: '',
    lastName: '',
  };

  if (typeof window === 'undefined') {
    return fallback;
  }

  try {
    const raw = window.sessionStorage.getItem(SIGNUP_STATE_STORAGE_KEY);
    if (!raw) {
      return fallback;
    }

    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) {
      return fallback;
    }

    const record = parsed as Record<string, unknown>;
    return {
      currentStep: clampStep(record.CurrentStep),
      email: typeof record.Email === 'string' ? record.Email : '',
      firstName: typeof record.FirstName === 'string' ? record.FirstName : '',
      lastName: typeof record.LastName === 'string' ? record.LastName : '',
    };
  } catch {
    return fallback;
  }
}

function persistSignupState(state: StoredSignupState): void {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    window.sessionStorage.setItem(
      SIGNUP_STATE_STORAGE_KEY,
      JSON.stringify(state),
    );
  } catch {
    // Non-fatal: sessionStorage may be unavailable in restricted contexts.
  }
}

function clearStoredSignupState(): void {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    window.sessionStorage.removeItem(SIGNUP_STATE_STORAGE_KEY);
  } catch {
    // Non-fatal.
  }
}

export function SignupPage() {
  const { signup } = useAuth();
  const navigate = useNavigate();

  const initialStateRef = useRef<InitialSignupState | null>(null);
  if (initialStateRef.current === null) {
    initialStateRef.current = readStoredSignupState();
  }

  const [currentStep, setCurrentStep] = useState<SignupStep>(
    initialStateRef.current.currentStep,
  );
  const [email, setEmail] = useState<string>(initialStateRef.current.email);
  const [firstName, setFirstName] = useState<string>(
    initialStateRef.current.firstName,
  );
  const [lastName, setLastName] = useState<string>(
    initialStateRef.current.lastName,
  );
  // Passwords are NEVER persisted in sessionStorage (GAP-03)
  const [password, setPassword] = useState<string>('');
  const [confirmPassword, setConfirmPassword] = useState<string>('');

  const [emailError, setEmailError] = useState<string | undefined>(undefined);
  const [firstNameError, setFirstNameError] = useState<string | undefined>(
    undefined,
  );
  const [lastNameError, setLastNameError] = useState<string | undefined>(
    undefined,
  );
  const [passwordError, setPasswordError] = useState<string | undefined>(
    undefined,
  );
  const [confirmPasswordError, setConfirmPasswordError] = useState<
    string | undefined
  >(undefined);

  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const activeInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    activeInputRef.current?.focus();
  }, [currentStep]);

  const saveWizardProgress = (
    nextStep: SignupStep,
    nextEmail: string,
    nextFirstName: string,
    nextLastName: string,
  ) => {
    persistSignupState({
      CurrentStep: nextStep,
      Email: nextEmail,
      FirstName: nextFirstName,
      LastName: nextLastName,
    });
  };

  const validateStep1 = (value = email): boolean => {
    const result = signupStep1Schema.safeParse({ email: value });
    if (!result.success) {
      setEmailError(result.error.issues[0]?.message);
      return false;
    }
    setEmailError(undefined);
    return true;
  };

  const validateStep2 = (value = firstName): boolean => {
    const result = signupStep2Schema.safeParse({ firstName: value });
    if (!result.success) {
      setFirstNameError(result.error.issues[0]?.message);
      return false;
    }
    setFirstNameError(undefined);
    return true;
  };

  const validateStep3 = (value = lastName): boolean => {
    const result = signupStep3Schema.safeParse({ lastName: value });
    if (!result.success) {
      setLastNameError(result.error.issues[0]?.message);
      return false;
    }
    setLastNameError(undefined);
    return true;
  };

  const validateStep4 = (value = password): boolean => {
    const result = signupStep4Schema.safeParse({ password: value });
    if (!result.success) {
      setPasswordError(result.error.issues[0]?.message);
      return false;
    }
    setPasswordError(undefined);
    return true;
  };

  const validateStep5 = (
    passValue = password,
    confirmValue = confirmPassword,
  ): boolean => {
    const result = signupStep5Schema.safeParse({
      password: passValue,
      confirmPassword: confirmValue,
    });
    if (!result.success) {
      const confirmIssue = result.error.issues.find(
        (issue) => issue.path[0] === 'confirmPassword',
      );
      setConfirmPasswordError(
        confirmIssue?.message ?? result.error.issues[0]?.message,
      );
      return false;
    }
    setConfirmPasswordError(undefined);
    return true;
  };

  const handleGoNext = () => {
    let isValid = false;
    switch (currentStep) {
      case 1:
        isValid = validateStep1();
        break;
      case 2:
        isValid = validateStep2();
        break;
      case 3:
        isValid = validateStep3();
        break;
      case 4:
        isValid = validateStep4();
        break;
      default:
        isValid = false;
    }

    if (isValid && currentStep < TOTAL_STEPS) {
      const nextStep = (currentStep + 1) as SignupStep;
      setCurrentStep(nextStep);
      saveWizardProgress(nextStep, email, firstName, lastName);
    }
  };

  const handleGoBack = () => {
    if (currentStep > 1 && !isSubmitting) {
      const prevStep = (currentStep - 1) as SignupStep;
      setCurrentStep(prevStep);
      saveWizardProgress(prevStep, email, firstName, lastName);
    }
  };

  const handleCompleteSignup = async () => {
    if (!validateStep5()) {
      return;
    }

    const fullValidation = signupSchema.safeParse({
      email,
      firstName,
      lastName,
      password,
      confirmPassword,
    });

    if (!fullValidation.success) {
      setServerError(
        fullValidation.error.issues[0]?.message ??
          'Please complete all required fields before submitting.',
      );
      return;
    }

    setIsSubmitting(true);
    setServerError(null);

    try {
      const session = await signup({
        email: fullValidation.data.email,
        password: fullValidation.data.password,
        firstName: fullValidation.data.firstName,
        lastName: fullValidation.data.lastName,
      });

      if (session.accessToken.trim().length > 0) {
        clearStoredSignupState();
        navigate('/');
      } else {
        setServerError(
          'Account created successfully, but auto-login failed. Please sign in manually.',
        );
      }
    } catch (error: unknown) {
      if (error instanceof ApiError) {
        setServerError(
          error.message ||
            'Could not register account. Email might already be in use.',
        );
      } else {
        setServerError(
          'An unexpected error occurred. Please try again later.',
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleFormSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) {
      return;
    }

    if (currentStep === TOTAL_STEPS) {
      void handleCompleteSignup();
    } else {
      handleGoNext();
    }
  };

  return (
    <div className="auth-wrapper">
      <div className="auth-card">
        <div className="text-center mb-4">
          <img
            src="/images/logo.png"
            alt="FleetNexus Logo"
            className="auth-logo mb-3"
          />
          <h1 className="h2 auth-title mb-2">Get Started</h1>
          <p className="auth-subtitle">Create a free account for your fleet</p>
        </div>

        {/* Progress Tracker (5 Steps — ADR-018, zero inline styles) */}
        <div
          className="mb-4"
          role="progressbar"
          aria-label="Account setup progress"
          aria-valuemin={1}
          aria-valuemax={TOTAL_STEPS}
          aria-valuenow={currentStep}
        >
          <div className="step-tracker-container mb-2">
            {[1, 2, 3, 4, 5].map((stepNum) => (
              <Fragment key={stepNum}>
                <div
                  className={`step-indicator ${
                    currentStep === stepNum
                      ? 'active'
                      : currentStep > stepNum
                        ? 'completed'
                        : ''
                  }`.trim()}
                >
                  <div className="step-dot" />
                </div>
                {stepNum < TOTAL_STEPS ? (
                  <div
                    className={`step-connector ${currentStep > stepNum ? 'completed' : ''}`.trim()}
                  />
                ) : null}
              </Fragment>
            ))}
          </div>
          <div className="roadmap-progress">
            <div className="wizard-track-progress" data-step={currentStep} />
          </div>
        </div>

        {serverError ? (
          <div
            className="alert alert-modern alert-modern-danger mb-4"
            role="alert"
          >
            <i
              className="bi bi-exclamation-triangle-fill"
              aria-hidden="true"
            />
            <div>{serverError}</div>
          </div>
        ) : null}

        <form onSubmit={handleFormSubmit} noValidate>
          {currentStep === 1 ? (
            <div className="animate-fade-in">
              <AuthInput
                ref={activeInputRef}
                id="input-email"
                title="What is your email address?"
                label="We'll use this email as your username to log in."
                placeholder="name@example.com"
                type="email"
                inputMode="email"
                autoCapitalize="none"
                autoCorrect="off"
                autoComplete="username email"
                iconClass="bi bi-envelope"
                value={email}
                error={emailError}
                onChange={(event) => {
                  const nextValue = event.target.value;
                  setEmail(nextValue);
                  if (emailError) {
                    validateStep1(nextValue);
                  }
                  saveWizardProgress(currentStep, nextValue, firstName, lastName);
                }}
              />
            </div>
          ) : null}

          {currentStep === 2 ? (
            <div className="animate-fade-in">
              <AuthInput
                ref={activeInputRef}
                id="input-firstname"
                title="What is your first name?"
                label="We'll use this to personalize your experience."
                placeholder="Jane"
                autoComplete="given-name"
                iconClass="bi bi-person"
                value={firstName}
                error={firstNameError}
                onChange={(event) => {
                  const nextValue = event.target.value;
                  setFirstName(nextValue);
                  if (firstNameError) {
                    validateStep2(nextValue);
                  }
                  saveWizardProgress(currentStep, email, nextValue, lastName);
                }}
              />
            </div>
          ) : null}

          {currentStep === 3 ? (
            <div className="animate-fade-in">
              <AuthInput
                ref={activeInputRef}
                id="input-lastname"
                title="What is your last name?"
                label="Please enter your last name for profile records."
                placeholder="Doe"
                autoComplete="family-name"
                iconClass="bi bi-person-badge"
                value={lastName}
                error={lastNameError}
                onChange={(event) => {
                  const nextValue = event.target.value;
                  setLastName(nextValue);
                  if (lastNameError) {
                    validateStep3(nextValue);
                  }
                  saveWizardProgress(currentStep, email, firstName, nextValue);
                }}
              />
            </div>
          ) : null}

          {currentStep === 4 ? (
            <div className="animate-fade-in">
              <AuthInput
                ref={activeInputRef}
                id="input-password"
                title="Choose a password"
                label="Make sure it's at least 6 characters long."
                placeholder="Minimum 6 characters"
                type="password"
                autoComplete="new-password"
                iconClass="bi bi-lock"
                value={password}
                error={passwordError}
                onChange={(event) => {
                  const nextValue = event.target.value;
                  setPassword(nextValue);
                  if (passwordError) {
                    validateStep4(nextValue);
                  }
                }}
              />
            </div>
          ) : null}

          {currentStep === 5 ? (
            <div className="animate-fade-in">
              <AuthInput
                ref={activeInputRef}
                id="input-confirm-password"
                title="Verify your password"
                label="Please re-type your password to confirm."
                placeholder="Re-enter password"
                type="password"
                autoComplete="new-password"
                iconClass="bi bi-shield-lock"
                disabled={isSubmitting}
                value={confirmPassword}
                error={confirmPasswordError}
                onChange={(event) => {
                  const nextValue = event.target.value;
                  setConfirmPassword(nextValue);
                  if (confirmPasswordError) {
                    validateStep5(password, nextValue);
                  }
                }}
              />
            </div>
          ) : null}

          <div className="row g-2 mt-4">
            <div className="col-6">
              <button
                type="button"
                className="auth-secondary-btn w-100"
                onClick={handleGoBack}
                disabled={currentStep === 1 || isSubmitting}
              >
                <i className="bi bi-arrow-left me-1" aria-hidden="true" />
                Previous
              </button>
            </div>
            <div className="col-6">
              {currentStep === TOTAL_STEPS ? (
                <button
                  type="submit"
                  className="auth-btn"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? (
                    <>
                      <span className="btn-spinner" aria-hidden="true" />
                      <span>Submitting...</span>
                    </>
                  ) : (
                    <>
                      <span>Submit</span>
                      <i className="bi bi-check-circle" aria-hidden="true" />
                    </>
                  )}
                </button>
              ) : (
                <button type="submit" className="auth-btn">
                  <span>Next</span>
                  <i className="bi bi-arrow-right" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        </form>

        <div className="auth-divider">or</div>

        <div className="text-center">
          <span className="text-muted">Already have an account? </span>
          <Link to="/login" className="auth-link">
            Sign in instead
          </Link>
        </div>
      </div>
    </div>
  );
}
