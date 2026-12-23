import { Link } from 'react-router-dom';

/**
 * Fallback 404 page matching Blazor `Pages/NotFound.razor` copy
 * with clean FleetNexus card styling and Return Home action.
 */
export function NotFoundPage() {
  return (
    <div className="container mt-5 text-center">
      <div className="card shadow border-0 p-5 mx-auto max-w-500">
        <i
          className="bi bi-compass display-1 text-primary mb-4"
          aria-hidden="true"
        />
        <h1 className="h3 fw-bold mb-2">Not Found</h1>
        <p className="text-muted mb-4">
          Sorry, the content you are looking for does not exist.
        </p>
        <div>
          <Link to="/" className="btn btn-primary btn-lg px-5">
            Return Home
          </Link>
        </div>
      </div>
    </div>
  );
}
