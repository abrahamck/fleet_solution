import type { ContactQueryFilters } from '@/types/contact.types';

export const queryKeys = {
  health: ['health'] as const,
  dashboard: {
    all: ['dashboard'] as const,
    kpis: ['dashboard', 'kpis'] as const,
  },
  vehicles: {
    all: ['vehicles'] as const,
    list: ['vehicles', 'list'] as const,
    detail: (id: string) => ['vehicles', 'detail', id] as const,
  },
  contacts: {
    all: ['contacts'] as const,
    list: (filters?: ContactQueryFilters) =>
      filters && Object.keys(filters).length > 0
        ? (['contacts', 'list', filters] as const)
        : (['contacts', 'list'] as const),
    summary: ['contacts', 'summary'] as const,
    detail: (id: string) => ['contacts', 'detail', id] as const,
  },
} as const;
