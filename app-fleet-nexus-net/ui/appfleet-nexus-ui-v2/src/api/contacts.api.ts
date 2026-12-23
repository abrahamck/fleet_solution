import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import type { SuccessResponse } from '@/types/api.types';
import type {
  ContactDetailDto,
  ContactKpiDto,
  ContactQueryFilters,
  ContactSummaryDto,
  ContactUpsertRequest,
} from '@/types/contact.types';
import { apiRequest } from './client';
import { queryKeys } from './queryKeys';

export function getContacts(
  filters?: ContactQueryFilters,
  signal?: AbortSignal,
): Promise<ContactSummaryDto[]> {
  const params = new URLSearchParams();
  if (filters?.q && filters.q.trim().length > 0) {
    params.set('q', filters.q.trim());
  }
  if (filters?.contactType && filters.contactType.trim().length > 0) {
    params.set('contactType', filters.contactType.trim());
  }
  if (filters?.status && filters.status.trim().length > 0) {
    params.set('status', filters.status.trim());
  }

  const queryString = params.toString();
  const path = queryString ? `/api/contacts?${queryString}` : '/api/contacts';

  return apiRequest<ContactSummaryDto[]>(path, {
    method: 'GET',
    signal,
  });
}

export function getContactsSummary(
  signal?: AbortSignal,
): Promise<ContactKpiDto> {
  return apiRequest<ContactKpiDto>('/api/contacts/summary', {
    method: 'GET',
    signal,
  });
}

export function getContactById(
  id: string,
  signal?: AbortSignal,
): Promise<ContactDetailDto> {
  return apiRequest<ContactDetailDto>(`/api/contacts/${id}`, {
    method: 'GET',
    signal,
  });
}

export function createContact(
  request: ContactUpsertRequest,
): Promise<ContactDetailDto> {
  return apiRequest<ContactDetailDto>('/api/contacts', {
    method: 'POST',
    body: request,
  });
}

export function updateContact(
  id: string,
  request: ContactUpsertRequest,
): Promise<ContactDetailDto> {
  return apiRequest<ContactDetailDto>(`/api/contacts/${id}`, {
    method: 'PUT',
    body: request,
  });
}

export function deleteContact(id: string): Promise<SuccessResponse> {
  return apiRequest<SuccessResponse>(`/api/contacts/${id}`, {
    method: 'DELETE',
  });
}

/**
 * Synchronizes client cache across contacts, contact summary, vehicles, and dashboard KPIs (ADR-015).
 */
async function invalidateCrossModuleFleetCaches(
  queryClient: QueryClient,
): Promise<void> {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: queryKeys.contacts.all }),
    queryClient.invalidateQueries({ queryKey: queryKeys.contacts.summary }),
    queryClient.invalidateQueries({ queryKey: queryKeys.vehicles.all }),
    queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.kpis }),
  ]);
}

export function useContactsQuery(
  filters?: ContactQueryFilters,
  enabled = true,
) {
  return useQuery({
    queryKey: queryKeys.contacts.list(filters),
    queryFn: ({ signal }) => getContacts(filters, signal),
    enabled,
  });
}

export function useContactsSummaryQuery(enabled = true) {
  return useQuery({
    queryKey: queryKeys.contacts.summary,
    queryFn: ({ signal }) => getContactsSummary(signal),
    enabled,
  });
}

export function useContactDetailQuery(
  id: string | null | undefined,
  enabled = true,
) {
  return useQuery({
    queryKey: queryKeys.contacts.detail(id ?? ''),
    queryFn: ({ signal }) => getContactById(id ?? '', signal),
    enabled: enabled && Boolean(id),
  });
}

export function useCreateContactMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (request: ContactUpsertRequest) => createContact(request),
    onSuccess: async () => {
      await invalidateCrossModuleFleetCaches(queryClient);
    },
  });
}

export interface UpdateContactMutationVariables {
  id: string;
  data: ContactUpsertRequest;
}

export function useUpdateContactMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: UpdateContactMutationVariables) =>
      updateContact(id, data),
    onSuccess: async () => {
      await invalidateCrossModuleFleetCaches(queryClient);
    },
  });
}

export function useDeleteContactMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteContact(id),
    onSuccess: async () => {
      await invalidateCrossModuleFleetCaches(queryClient);
    },
  });
}
