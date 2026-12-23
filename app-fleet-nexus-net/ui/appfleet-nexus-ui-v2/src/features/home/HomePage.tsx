import { useAuth } from '@/auth/AuthContext';
import { DashboardView } from './DashboardView';
import { LandingView } from './LandingView';

/**
 * Dual-mode root route (`/` — ADR-019):
 * Renders `<DashboardView />` for authenticated users and `<LandingView />`
 * for unauthenticated visitors with zero redirect loops.
 */
export function HomePage() {
  const { isAuthenticated } = useAuth();

  return (
    <div className="container py-4">
      {isAuthenticated ? <DashboardView /> : <LandingView />}
    </div>
  );
}
