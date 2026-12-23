import type { HealthResponse } from '@/types/api.types';
import { apiRequest } from './client';

export function getHealth(signal?: AbortSignal): Promise<HealthResponse> {
  return apiRequest<HealthResponse>('/api/health', {
    method: 'GET',
    skipAuth: true,
    signal,
  });
}
