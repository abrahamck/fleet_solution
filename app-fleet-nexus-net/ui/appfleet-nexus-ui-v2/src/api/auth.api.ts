import type { MessageResponse } from '@/types/api.types';
import type {
  AuthResponse,
  LoginRequest,
  RefreshRequest,
  SignupRequest,
} from '@/types/auth.types';
import { apiRequest } from './client';

export function login(request: LoginRequest): Promise<AuthResponse> {
  return apiRequest<AuthResponse>('/api/auth/login', {
    method: 'POST',
    body: request,
    skipAuth: true,
  });
}

export function signup(request: SignupRequest): Promise<AuthResponse> {
  return apiRequest<AuthResponse>('/api/auth/signup', {
    method: 'POST',
    body: request,
    skipAuth: true,
  });
}

export function refreshSession(request: RefreshRequest): Promise<AuthResponse> {
  return apiRequest<AuthResponse>('/api/auth/refresh', {
    method: 'POST',
    body: request,
    skipAuth: true,
  });
}

export function logout(): Promise<MessageResponse> {
  return apiRequest<MessageResponse>('/api/auth/logout', {
    method: 'POST',
  });
}
