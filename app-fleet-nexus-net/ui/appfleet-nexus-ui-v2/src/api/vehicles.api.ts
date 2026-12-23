import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import type { SuccessResponse } from '@/types/api.types';
import type { VehicleContactAssignmentDto } from '@/types/contact.types';
import type {
  CreateVehicleResponse,
  ReassignVehicleRequest,
  UpdateVehicleResponse,
  VehicleDetailDto,
  VehicleUpsertRequest,
} from '@/types/vehicle.types';
import { apiRequest } from './client';
import { queryKeys } from './queryKeys';

export function getVehicles(signal?: AbortSignal): Promise<VehicleDetailDto[]> {
  return apiRequest<VehicleDetailDto[]>('/api/vehicles', {
    method: 'GET',
    signal,
  });
}

export function getVehicleById(
  id: string,
  signal?: AbortSignal,
): Promise<VehicleDetailDto> {
  return apiRequest<VehicleDetailDto>(`/api/vehicles/${id}`, {
    method: 'GET',
    signal,
  });
}

export function createVehicle(
  request: VehicleUpsertRequest,
): Promise<CreateVehicleResponse> {
  return apiRequest<CreateVehicleResponse>('/api/vehicles', {
    method: 'POST',
    body: request,
  });
}

export function updateVehicle(
  id: string,
  request: VehicleUpsertRequest,
): Promise<UpdateVehicleResponse> {
  return apiRequest<UpdateVehicleResponse>(`/api/vehicles/${id}`, {
    method: 'PUT',
    body: request,
  });
}

export function deleteVehicle(id: string): Promise<SuccessResponse> {
  return apiRequest<SuccessResponse>(`/api/vehicles/${id}`, {
    method: 'DELETE',
  });
}

export function reassignVehicle(
  id: string,
  request: ReassignVehicleRequest,
): Promise<VehicleContactAssignmentDto[]> {
  return apiRequest<VehicleContactAssignmentDto[]>(
    `/api/vehicles/${id}/reassign`,
    {
      method: 'POST',
      body: request,
    },
  );
}

/**
 * Synchronizes client cache across vehicles, contacts, contact summary, and dashboard KPIs (ADR-015).
 */
async function invalidateCrossModuleFleetCaches(
  queryClient: QueryClient,
): Promise<void> {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: queryKeys.vehicles.all }),
    queryClient.invalidateQueries({ queryKey: queryKeys.contacts.all }),
    queryClient.invalidateQueries({ queryKey: queryKeys.contacts.summary }),
    queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.kpis }),
  ]);
}

export function useVehiclesQuery(enabled = true) {
  return useQuery({
    queryKey: queryKeys.vehicles.list,
    queryFn: ({ signal }) => getVehicles(signal),
    enabled,
  });
}

export function useVehicleDetailQuery(
  id: string | null | undefined,
  enabled = true,
) {
  return useQuery({
    queryKey: queryKeys.vehicles.detail(id ?? ''),
    queryFn: ({ signal }) => getVehicleById(id ?? '', signal),
    enabled: enabled && Boolean(id),
  });
}

export function useCreateVehicleMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (request: VehicleUpsertRequest) => createVehicle(request),
    onSuccess: async () => {
      await invalidateCrossModuleFleetCaches(queryClient);
    },
  });
}

export interface UpdateVehicleMutationVariables {
  id: string;
  data: VehicleUpsertRequest;
}

export function useUpdateVehicleMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: UpdateVehicleMutationVariables) =>
      updateVehicle(id, data),
    onSuccess: async () => {
      await invalidateCrossModuleFleetCaches(queryClient);
    },
  });
}

export function useDeleteVehicleMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteVehicle(id),
    onSuccess: async () => {
      await invalidateCrossModuleFleetCaches(queryClient);
    },
  });
}

export interface ReassignVehicleMutationVariables {
  id: string;
  data: ReassignVehicleRequest;
}

export function useReassignVehicleMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: ReassignVehicleMutationVariables) =>
      reassignVehicle(id, data),
    onSuccess: async () => {
      await invalidateCrossModuleFleetCaches(queryClient);
    },
  });
}
