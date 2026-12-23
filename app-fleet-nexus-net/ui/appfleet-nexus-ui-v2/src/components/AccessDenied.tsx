import { Link } from 'react-router-dom';

/**
 * 1:1 port of Blazor `App.razor` `<NotAuthorized>` Access Denied card
 * with zero inline styles and SPA navigation links.
 */
export function AccessDenied() {
  return (
    <div className="container mt-5 text-center">
      <div className="card shadow border-0 p-5 mx-auto max-w-500">
        <i
          className="bi bi-shield-lock display-1 text-danger mb-4"
          aria-hidden="true"
        />
        <h1 className="h3 fw-bold mb-2">Access Denied</h1>
        <p className="text-muted mb-4">
          You need to sign in to access this resource.
        </p>
        <div className="d-flex flex-column gap-3 align-items-center">
          <Link to="/login" className="btn btn-primary btn-lg px-5">
            Sign In
          </Link>
          <div className="d-flex gap-3 justify-content-center flex-wrap">
            <Link to="/signup" className="auth-link">
              Create Account
            </Link>
            <span className="text-muted" aria-hidden="true">
              &middot;
            </span>
            <Link to="/" className="auth-link">
              Return Home
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
