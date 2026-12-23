import { useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { registerAlpha } from '@/api/alpha.api';
import { ApiError } from '@/api/client';
import { alphaStep2Schema, alphaStep3Schema } from '@/schemas/alpha.schema';
import { ALPHA_ROADBLOCK_OPTIONS } from '@/types/alpha.types';

const ALPHA_REGISTERED_KEY = 'fleetnexus_alpha_registered';
const ALPHA_EMAIL_KEY = 'fleetnexus_alpha_email';
const ALPHA_ROADBLOCK_KEY = 'fleetnexus_alpha_roadblock';

type AlphaStep = 1 | 2 | 3 | 4;

interface InitialAlphaState {
  currentStep: AlphaStep;
  email: string;
  selectedRoadblocks: string[];
  savedRoadblockDisplay: string;
}

function readStoredAlphaState(): InitialAlphaState {
  const fallback: InitialAlphaState = {
    currentStep: 1,
    email: '',
    selectedRoadblocks: [],
    savedRoadblockDisplay: '',
  };

  if (typeof window === 'undefined') {
    return fallback;
  }

  try {
    const isRegistered =
      window.localStorage.getItem(ALPHA_REGISTERED_KEY) === 'true';
    if (!isRegistered) {
      return fallback;
    }

    const storedEmail = window.localStorage.getItem(ALPHA_EMAIL_KEY) ?? '';
    const storedRoadblocks =
      window.localStorage.getItem(ALPHA_ROADBLOCK_KEY) ?? '';

    return {
      currentStep: 4,
      email: storedEmail,
      selectedRoadblocks: storedRoadblocks
        ? storedRoadblocks
            .split(', ')
            .map((item) => item.trim())
            .filter(Boolean)
        : [],
      savedRoadblockDisplay: storedRoadblocks,
    };
  } catch {
    return fallback;
  }
}

export function LandingView() {
  const initialStateRef = useRef<InitialAlphaState | null>(null);
  if (initialStateRef.current === null) {
    initialStateRef.current = readStoredAlphaState();
  }

  const [currentStep, setCurrentStep] = useState<AlphaStep>(
    initialStateRef.current.currentStep,
  );
  const [selectedRoadblocks, setSelectedRoadblocks] = useState<string[]>(
    initialStateRef.current.selectedRoadblocks,
  );
  const [customRoadblock, setCustomRoadblock] = useState<string>('');
  const [savedRoadblockDisplay, setSavedRoadblockDisplay] = useState<string>(
    initialStateRef.current.savedRoadblockDisplay,
  );
  const [email, setEmail] = useState<string>(initialStateRef.current.email);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const computeDisplayRoadblocks = (): string => {
    if (savedRoadblockDisplay.trim().length > 0) {
      return savedRoadblockDisplay;
    }

    return selectedRoadblocks
      .map((item) =>
        item === 'Other'
          ? customRoadblock.trim() || 'Custom Roadblock'
          : item,
      )
      .join(', ');
  };

  const handleGoToStep2 = () => {
    setCurrentStep(2);
    setValidationError(null);
  };

  const handleToggleRoadblock = (roadblockValue: string) => {
    setSelectedRoadblocks((prev) =>
      prev.includes(roadblockValue)
        ? prev.filter((item) => item !== roadblockValue)
        : [...prev, roadblockValue],
    );
    setValidationError(null);
  };

  const handleGoToStep3 = () => {
    const result = alphaStep2Schema.safeParse({
      roadblocks: selectedRoadblocks,
      customRoadblock,
    });

    if (!result.success) {
      setValidationError(
        result.error.issues[0]?.message ??
          'Please select at least one roadblock first!',
      );
      return;
    }

    setValidationError(null);
    setEmailError(null);
    setCurrentStep(3);
  };

  const handleRegisterAlpha = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) {
      return;
    }

    setEmailError(null);

    const validation = alphaStep3Schema.safeParse({ email });
    if (!validation.success) {
      setEmailError(
        validation.error.issues[0]?.message ??
          'Please enter a valid business email address.',
      );
      return;
    }

    setIsSubmitting(true);

    try {
      const trimmedEmail = validation.data.email;
      const trimmedCustom = customRoadblock.trim();

      await registerAlpha({
        email: trimmedEmail,
        roadblocks: selectedRoadblocks,
        customRoadblock: trimmedCustom.length > 0 ? trimmedCustom : null,
      });

      const roadblockDisplay = selectedRoadblocks
        .map((item) =>
          item === 'Other' ? trimmedCustom || 'Custom Roadblock' : item,
        )
        .join(', ');

      try {
        window.localStorage.setItem(ALPHA_REGISTERED_KEY, 'true');
        window.localStorage.setItem(ALPHA_EMAIL_KEY, trimmedEmail);
        window.localStorage.setItem(ALPHA_ROADBLOCK_KEY, roadblockDisplay);
      } catch {
        // Non-fatal: localStorage may be unavailable.
      }

      setEmail(trimmedEmail);
      setSavedRoadblockDisplay(roadblockDisplay);
      setCurrentStep(4);
    } catch (error: unknown) {
      if (error instanceof ApiError) {
        setEmailError(
          error.message ||
            'Unable to submit your registration. Please try again.',
        );
      } else {
        setEmailError('A network error occurred. Please check your connection.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReset = () => {
    setCurrentStep(1);
    setEmail('');
    setSelectedRoadblocks([]);
    setCustomRoadblock('');
    setSavedRoadblockDisplay('');
    setEmailError(null);
    setValidationError(null);

    try {
      window.localStorage.removeItem(ALPHA_REGISTERED_KEY);
      window.localStorage.removeItem(ALPHA_EMAIL_KEY);
      window.localStorage.removeItem(ALPHA_ROADBLOCK_KEY);
    } catch {
      // Non-fatal.
    }
  };

  return (
    <div className="landing-hero text-center animate-fade-in">
      <div className="mb-4">
        <img
          src="/images/logo.png"
          alt="FleetNexus Logo"
          className="landing-logo"
        />
      </div>

      <div
        className="roadmap-progress max-w-500 mx-auto mb-4"
        role="progressbar"
        aria-label="Alpha registration progress"
        aria-valuemin={1}
        aria-valuemax={4}
        aria-valuenow={currentStep}
      >
        <div className="alpha-progress" data-step={currentStep} />
      </div>

      <h1 className="landing-headline">
        The ultimate fleet companion is being built.{' '}
        <span className="text-primary">Shape it with us.</span>
      </h1>

      {currentStep === 1 ? (
        <div>
          <p className="landing-subheadline text-center max-w-800 mx-auto">
            We&rsquo;re building FleetNexus specifically for small businesses
            that need simple, powerful vehicle management without the enterprise
            price tag. Join our Alpha today, tell us your biggest roadblock, and
            lock in a free tier for life. Click{' '}
            <button
              type="button"
              onClick={handleGoToStep2}
              className="btn btn-link p-0 align-baseline text-primary fw-bold text-decoration-underline"
            >
              here
            </button>{' '}
            to proceed
          </p>

          <div className="d-flex flex-wrap justify-content-center gap-3 mt-3">
            <button
              type="button"
              className="btn-pulse"
              onClick={handleGoToStep2}
            >
              <span>Join the Alpha</span>
              <i className="bi bi-arrow-right" aria-hidden="true" />
            </button>
            <Link
              to="/login"
              className="btn btn-outline-primary d-inline-flex align-items-center px-4 fw-semibold"
            >
              <i
                className="bi bi-box-arrow-in-right me-2"
                aria-hidden="true"
              />
              <span>Try Live Demo</span>
            </Link>
          </div>
        </div>
      ) : null}

      {currentStep === 2 ? (
        <div className="landing-card text-start animate-fade-in">
          <h2 className="h3 fw-bold mb-4 text-center">
            What is your biggest fleet roadblock?
          </h2>

          <div className="roadblock-grid">
            {ALPHA_ROADBLOCK_OPTIONS.map((option) => {
              const isSelected = selectedRoadblocks.includes(option.value);
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={isSelected}
                  className={`roadblock-option-card ${isSelected ? 'selected' : ''}`.trim()}
                  onClick={() => handleToggleRoadblock(option.value)}
                >
                  <span
                    className={`roadblock-icon-wrapper ${option.iconAccentClass}`}
                    aria-hidden="true"
                  >
                    {option.icon}
                  </span>
                  <span className="roadblock-title">{option.title}</span>
                  <span className="roadblock-desc">{option.description}</span>
                </button>
              );
            })}
          </div>

          {selectedRoadblocks.includes('Other') ? (
            <div className="mb-4 mx-auto max-w-500">
              <label htmlFor="customRoadblock" className="form-label fw-semibold">
                Specify your main roadblock:
              </label>
              <textarea
                id="customRoadblock"
                className="form-control"
                rows={2}
                placeholder="e.g. Managing driver shifts, dispatch logs, etc."
                value={customRoadblock}
                onChange={(event) => {
                  setCustomRoadblock(event.target.value);
                  if (validationError) {
                    setValidationError(null);
                  }
                }}
              />
            </div>
          ) : null}

          {validationError ? (
            <div
              className="form-error-msg text-center mb-3 fw-semibold animate-fade-in"
              role="alert"
            >
              <i
                className="bi bi-exclamation-circle-fill me-1"
                aria-hidden="true"
              />
              {validationError}
            </div>
          ) : null}

          <div className="text-center">
            <button
              type="button"
              className="btn-pulse"
              onClick={handleGoToStep3}
            >
              <span>Join Alpha</span>
            </button>
          </div>
        </div>
      ) : null}

      {currentStep === 3 ? (
        <div className="landing-card text-center animate-fade-in">
          <div className="alpha-email-container py-3">
            <h2 className="h3 fw-bold mb-2">Secure your Lifetime Free Tier</h2>
            <p className="text-muted mb-4">
              Early Alpha users get a lifetime free account tier when we launch.
            </p>

            <form onSubmit={handleRegisterAlpha} noValidate>
              <label htmlFor="alpha-business-email" className="visually-hidden">
                Business email address
              </label>
              <div className="input-glow-group">
                <input
                  id="alpha-business-email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  className="input-glow"
                  placeholder="Enter your business email"
                  value={email}
                  disabled={isSubmitting}
                  aria-invalid={Boolean(emailError)}
                  aria-describedby={emailError ? 'alpha-email-error' : undefined}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    if (emailError) {
                      setEmailError(null);
                    }
                  }}
                />
                <button
                  type="submit"
                  className="btn-pulse"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? (
                    <>
                      <span
                        className="spinner-border spinner-border-sm me-1"
                        role="status"
                        aria-hidden="true"
                      />
                      <span>Submitting...</span>
                    </>
                  ) : (
                    <span>Submit</span>
                  )}
                </button>
              </div>
            </form>

            {emailError ? (
              <div
                id="alpha-email-error"
                className="form-error-msg text-center mt-2 fw-semibold animate-fade-in"
                role="alert"
              >
                <i
                  className="bi bi-exclamation-circle-fill me-1"
                  aria-hidden="true"
                />
                {emailError}
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      {currentStep === 4 ? (
        <div className="landing-card text-center py-5 animate-fade-in">
          <div className="mb-3">
            <i
              className="bi bi-patch-check-fill animated-success-icon"
              aria-hidden="true"
            />
          </div>
          <h2 className="fw-bold text-success mb-2">Alpha Access Secured!</h2>
          <div className="mb-3">
            <span className="badge-glow-locked">
              <i className="bi bi-gift-fill" aria-hidden="true" /> Free Tier for
              Life locked
            </span>
          </div>
          <p className="lead max-w-600 mx-auto text-muted">
            Thank you for registering with <strong>{email}</strong>. We&rsquo;ve
            registered your biggest roadblocks:{' '}
            <em>&ldquo;{computeDisplayRoadblocks()}&rdquo;</em>.
          </p>
          <div className="alert alert-modern alert-modern-info max-w-500 mx-auto mt-4 text-start">
            <i
              className="bi bi-info-circle-fill text-primary fs-4"
              aria-hidden="true"
            />
            <div>
              <strong>What&rsquo;s next?</strong> We are actively building
              FleetNexus. You will receive updates, alpha builds, and your
              lifetime account instructions at this email address.
            </div>
          </div>
          <button
            type="button"
            className="btn btn-outline-secondary btn-sm mt-4"
            onClick={handleReset}
          >
            <i className="bi bi-arrow-repeat me-1" aria-hidden="true" /> Submit
            another roadblock / email
          </button>
        </div>
      ) : null}
    </div>
  );
}
