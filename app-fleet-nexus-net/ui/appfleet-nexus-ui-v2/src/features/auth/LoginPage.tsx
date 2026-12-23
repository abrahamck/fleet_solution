import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { ApiError } from '@/api/client';
import { useAuth } from '@/auth/AuthContext';
import { AuthInput } from '@/components/AuthInput';
import { loginSchema, type LoginFormValues } from '@/schemas/auth.schema';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  });

  const onSubmit = async (values: LoginFormValues) => {
    setErrorMessage(null);
    try {
      await login({
        email: values.email.trim(),
        password: values.password,
      });
      navigate('/');
    } catch (error: unknown) {
      if (error instanceof ApiError) {
        setErrorMessage(error.message || 'Invalid email or password.');
      } else {
        setErrorMessage(
          'An unexpected error occurred. Please try again later.',
        );
      }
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
          <h1 className="h2 auth-title mb-2">Welcome Back</h1>
          <p className="auth-subtitle">Sign in to manage your fleet</p>
        </div>

        {errorMessage ? (
          <div
            className="alert alert-modern alert-modern-danger mb-4"
            role="alert"
          >
            <i
              className="bi bi-exclamation-triangle-fill"
              aria-hidden="true"
            />
            <div>{errorMessage}</div>
          </div>
        ) : null}

        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <AuthInput
            id="login-email"
            label="Email Address"
            placeholder="Email Address"
            type="email"
            inputMode="email"
            autoCapitalize="none"
            autoCorrect="off"
            autoComplete="username email"
            iconClass="bi bi-envelope"
            disabled={isSubmitting}
            error={errors.email?.message}
            {...register('email')}
          />

          <AuthInput
            id="login-password"
            label="Password"
            placeholder="Password"
            type="password"
            autoComplete="current-password"
            iconClass="bi bi-lock"
            disabled={isSubmitting}
            error={errors.password?.message}
            {...register('password')}
          />

          <button
            type="submit"
            className="auth-btn mt-4"
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <>
                <span className="btn-spinner" aria-hidden="true" />
                <span>Signing in...</span>
              </>
            ) : (
              <>
                <span>Sign In</span>
                <i className="bi bi-arrow-right" aria-hidden="true" />
              </>
            )}
          </button>
        </form>

        <div className="auth-divider">or</div>

        <div className="text-center">
          <span className="text-muted">Don&apos;t have an account? </span>
          <Link to="/signup" className="auth-link">
            Sign up now
          </Link>
        </div>
      </div>
    </div>
  );
}
