import { render, screen } from '@testing-library/react';
import { createElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '@/App';
import { purgeLegacyBlazorCaches } from '@/main';

describe('Wave 0 bootstrap & legacy Blazor cache cleanup (GAP-09)', () => {
  const originalCachesDescriptor = Object.getOwnPropertyDescriptor(window, 'caches');
  const originalServiceWorkerDescriptor = Object.getOwnPropertyDescriptor(
    navigator,
    'serviceWorker',
  );

  afterEach(() => {
    if (originalCachesDescriptor) {
      Object.defineProperty(window, 'caches', originalCachesDescriptor);
    } else {
      Reflect.deleteProperty(window, 'caches');
    }

    if (originalServiceWorkerDescriptor) {
      Object.defineProperty(navigator, 'serviceWorker', originalServiceWorkerDescriptor);
    } else {
      Reflect.deleteProperty(navigator, 'serviceWorker');
    }
  });

  it('renders the root App shell and primary heading cleanly', () => {
    render(createElement(App));
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
  });

  it('deletes blazor-resources-* and dotnet-resources-* caches and unregisters stray service workers', async () => {
    const deleteMock = vi.fn().mockResolvedValue(true);
    const keysMock = vi
      .fn()
      .mockResolvedValue([
        'blazor-resources-/v1',
        'dotnet-resources-sha256-abc',
        'user-preferences-v1',
      ]);

    Object.defineProperty(window, 'caches', {
      configurable: true,
      value: {
        keys: keysMock,
        delete: deleteMock,
      },
    });

    const unregisterMock = vi.fn().mockResolvedValue(true);
    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      value: {
        getRegistrations: vi.fn().mockResolvedValue([{ unregister: unregisterMock }]),
      },
    });

    await purgeLegacyBlazorCaches();

    expect(keysMock).toHaveBeenCalledTimes(1);
    expect(deleteMock).toHaveBeenCalledTimes(2);
    expect(deleteMock).toHaveBeenCalledWith('blazor-resources-/v1');
    expect(deleteMock).toHaveBeenCalledWith('dotnet-resources-sha256-abc');
    expect(deleteMock).not.toHaveBeenCalledWith('user-preferences-v1');
    expect(unregisterMock).toHaveBeenCalledTimes(1);
  });

  it('handles missing caches and serviceWorker APIs gracefully', async () => {
    Reflect.deleteProperty(window, 'caches');
    Reflect.deleteProperty(navigator, 'serviceWorker');

    await expect(purgeLegacyBlazorCaches()).resolves.toBeUndefined();
  });

  it('intercepts GET /api/health via MSW default handler', async () => {
    const response = await fetch('http://localhost:5067/api/health');
    expect(response.ok).toBe(true);
    const body = (await response.json()) as { status: string; timestamp: string };
    expect(body.status).toBe('healthy');
    expect(typeof body.timestamp).toBe('string');
  });
});
