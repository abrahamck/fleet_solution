import { useQuery } from '@tanstack/react-query';
import type { DashboardKpiDto } from '@/types/dashboard.types';
import { apiRequest } from './client';
import { queryKeys } from './queryKeys';

export function getDashboardKpis(
  signal?: AbortSignal,
): Promise<DashboardKpiDto> {
  return apiRequest<DashboardKpiDto>('/api/dashboard/kpis', {
    method: 'GET',
    signal,
  });
}

export function useDashboardKpisQuery(enabled = true) {
  return useQuery({
    queryKey: queryKeys.dashboard.kpis,
    queryFn: ({ signal }) => getDashboardKpis(signal),
    enabled,
  });
}
