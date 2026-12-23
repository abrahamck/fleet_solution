import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/tokens.css';
import './styles/app.css';
import { App } from './App';

const LEGACY_CACHE_PREFIXES = ['blazor-resources-', 'dotnet-resources-'] as const;

/**
 * Purges legacy Blazor WebAssembly Cache Storage entries (`blazor-resources-*`,
 * `dotnet-resources-*`) and unregisters any stray service workers left over
 * from pre-migration visits (GAP-09).
 */
export async function purgeLegacyBlazorCaches(): Promise<void> {
  try {
    if (typeof window !== 'undefined' && 'caches' in window && window.caches) {
      const keys = await window.caches.keys();
      const legacyKeys = keys.filter((key) =>
        LEGACY_CACHE_PREFIXES.some((prefix) => key.startsWith(prefix)),
      );
      await Promise.all(legacyKeys.map((key) => window.caches.delete(key)));
    }
  } catch {
    // Non-fatal: cache storage may be unavailable in restricted contexts.
  }

  try {
    if (
      typeof navigator !== 'undefined' &&
      'serviceWorker' in navigator &&
      typeof navigator.serviceWorker?.getRegistrations === 'function'
    ) {
      const registrations = await navigator.serviceWorker.getRegistrations();
      await Promise.all(registrations.map((registration) => registration.unregister()));
    }
  } catch {
    // Non-fatal: service worker cleanup is best-effort.
  }
}

const rootElement = document.getElementById('root');
if (rootElement) {
  void purgeLegacyBlazorCaches();
  createRoot(rootElement).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
