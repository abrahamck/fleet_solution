import type { ReactNode } from 'react';
import { Outlet } from 'react-router-dom';
import { AccessDenied } from '@/components/AccessDenied';
import { useAuth } from './AuthContext';

export interface ProtectedRouteProps {
  children?: ReactNode;
}

/**
 * Guards authenticated routes by rendering `<AccessDenied />` when unauthenticated
 * (matching Blazor `App.razor` `<NotAuthorized>` with no redirect loop).
 */
export function ProtectedRoute({ children }: ProtectedRouteProps) {
  const { isAuthenticated } = useAuth();

  if (!isAuthenticated) {
    return <AccessDenied />;
  }

  return children !== undefined ? <>{children}</> : <Outlet />;
}
