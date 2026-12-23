import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterAll, afterEach, beforeAll } from 'vitest';
import { server } from './mocks/server';

// Vitest's jsdom environment provides a jsdom AbortSignal that fails Node
// undici's RequestInit validation when TanStack Query v5 forwards queryFn's
// signal into fetch() under MSW v2.
function isCompatibleAbortSignal(signal: AbortSignal): boolean {
  try {
    new Request('http://localhost', { signal });
    return true;
  } catch {
    return false;
  }
}

let originalFetch: typeof globalThis.fetch | null = null;

beforeAll(() => {
  server.listen({ onUnhandledRequest: 'error' });
  originalFetch = globalThis.fetch;
  const mswFetch = globalThis.fetch;

  globalThis.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    if (init?.signal && !isCompatibleAbortSignal(init.signal)) {
      const { signal, ...rest } = init;
      if (signal.aborted) {
        return Promise.reject(
          signal.reason instanceof Error
            ? signal.reason
            : new DOMException('The operation was aborted.', 'AbortError'),
        );
      }
      return mswFetch(input, rest);
    }
    return mswFetch(input, init);
  };
});

afterEach(() => {
  cleanup();
  server.resetHandlers();
  window.localStorage.clear();
  window.sessionStorage.clear();
});

afterAll(() => {
  if (originalFetch) {
    globalThis.fetch = originalFetch;
    originalFetch = null;
  }
  server.close();
});
