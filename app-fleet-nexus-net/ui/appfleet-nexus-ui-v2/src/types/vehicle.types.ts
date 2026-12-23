import type {
  AssociationRole,
  ContactAddressDto,
  ContactPhoneDto,
  VehicleContactAssignmentDto,
} from './contact.types';

export type VehicleStatus = 'Active' | 'Maintenance' | 'Inactive';

export type VehicleType =
  | 'Truck'
  | 'Trailer'
  | 'Van'
  | 'Sedan'
  | 'SUV'
  | 'Other';

export type ReassignMode = 'ReplacePrimary' | 'AddSecondary';

export const VEHICLE_STATUSES: readonly VehicleStatus[] = [
  'Active',
  'Maintenance',
  'Inactive',
] as const;

export const VEHICLE_TYPES: readonly VehicleType[] = [
  'Truck',
  'Trailer',
  'Van',
  'Sedan',
  'SUV',
  'Other',
] as const;

export type VehicleAssignedContactDto = VehicleContactAssignmentDto;

export interface VehicleDetailDto {
  id: string;
  unitNumber: string;
  vin?: string | null;
  make?: string | null;
  model?: string | null;
  year?: number | null;
  licensePlate?: string | null;
  licenseState?: string | null;
  type?: VehicleType | string | null;
  status: VehicleStatus | string;
  primaryGarageAddress?: string | null;
  assignedContacts: VehicleAssignedContactDto[];
  contactAddresses: ContactAddressDto[];
  contactPhones: ContactPhoneDto[];
}

export type VehicleDto = VehicleDetailDto;

/**
 * Request body for POST /api/vehicles and PUT /api/vehicles/{id}.
 * Omits `id` on create (backend generates Guid).
 */
export interface VehicleUpsertRequest {
  unitNumber: string;
  vin?: string | null;
  make?: string | null;
  model?: string | null;
  year?: number | null;
  licensePlate?: string | null;
  licenseState?: string | null;
  type?: VehicleType | string | null;
  status: VehicleStatus | string;
  assignedContacts: VehicleAssignedContactDto[];
  contactAddresses: ContactAddressDto[];
}

/**
 * POST /api/vehicles returns 201 Created with `{ id: string }`.
 */
export interface CreateVehicleResponse {
  id: string;
}

/**
 * PUT /api/vehicles/{id} returns 200 OK with `{ id: string }`.
 */
export interface UpdateVehicleResponse {
  id: string;
}

export interface ReassignVehicleRequest {
  newContactId: string;
  associationRole: AssociationRole | string;
  reassignMode: ReassignMode;
}
