import type {
  RegisterAlphaRequest,
  RegisterAlphaResponse,
} from '@/types/alpha.types';
import { apiRequest } from './client';

export function registerAlpha(
  request: RegisterAlphaRequest,
): Promise<RegisterAlphaResponse> {
  return apiRequest<RegisterAlphaResponse>('/api/alpha/register', {
    method: 'POST',
    body: request,
    skipAuth: true,
  });
}
