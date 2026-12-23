import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';

const ROUTE_TITLES: Readonly<Record<string, string>> = {
  '/': 'Home - FleetNexus',
  '/login': 'Sign In - FleetNexus',
  '/signup': 'Create Account - FleetNexus',
  '/inventory': 'Inventory - FleetNexus',
};

const DEFAULT_NOT_FOUND_TITLE = 'Not Found - FleetNexus';

function resolveTitle(pathname: string): string {
  const normalized =
    pathname.length > 1 ? pathname.replace(/\/+$/, '').toLowerCase() : '/';
  return ROUTE_TITLES[normalized] ?? DEFAULT_NOT_FOUND_TITLE;
}

/**
 * Mirrors Blazor `<PageTitle>` and `<FocusOnNavigate Selector="h1" />` (GAP-07):
 * updates `document.title` on route changes and shifts keyboard focus to the
 * primary `<h1>` heading when navigating between routes.
 */
export function RouteFocusManager() {
  const { pathname } = useLocation();
  const isFirstRenderRef = useRef(true);

  useEffect(() => {
    document.title = resolveTitle(pathname);

    if (isFirstRenderRef.current) {
      isFirstRenderRef.current = false;
      return;
    }

    const heading = document.querySelector<HTMLElement>('h1');
    if (heading) {
      if (!heading.hasAttribute('tabindex')) {
        heading.setAttribute('tabindex', '-1');
      }
      heading.focus();
    }
  }, [pathname]);

  return null;
}
