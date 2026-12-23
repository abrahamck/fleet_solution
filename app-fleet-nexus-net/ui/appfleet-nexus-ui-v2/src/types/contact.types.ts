export type ContactType =
  | 'Driver'
  | 'FleetManager'
  | 'Dispatcher'
  | 'Customer'
  | 'Vendor'
  | 'Other';

export type ContactStatus = 'Active' | 'Inactive';

export type AssociationRole = 'Driver' | 'ResponsibleContact';

export const CONTACT_TYPES: readonly ContactType[] = [
  'Driver',
  'FleetManager',
  'Dispatcher',
  'Customer',
  'Vendor',
  'Other',
] as const;

export const CONTACT_STATUSES: readonly ContactStatus[] = [
  'Active',
  'Inactive',
] as const;

export interface ContactPhoneDto {
  id?: string;
  label?: string | null;
  isPrimary: boolean;
  phoneNumber: string;
}

export interface ContactEmailDto {
  id?: string;
  label?: string | null;
  isPrimary: boolean;
  emailAddress: string;
}

export interface ContactAddressDto {
  id?: string;
  label?: string | null;
  isPrimary: boolean;
  addressLine1?: string | null;
  addressLine2?: string | null;
  addressLine3?: string | null;
  addressLine4?: string | null;
  city?: string | null;
  state?: string | null;
  postalCode?: string | null;
  country: string;
}

export interface VehicleContactAssignmentDto {
  id?: string;
  vehicleId?: string;
  vehicleUnitNumber?: string | null;
  contactId: string;
  contactFullName?: string | null;
  associationRole: AssociationRole | string;
  isPrimary: boolean;
  assignedDate?: string;
}

export interface ContactSummaryDto {
  id: string;
  uniqueId?: string | null;
  fullName: string;
  contactType: ContactType | string;
  status: ContactStatus | string;
  primaryPhone?: string | null;
  primaryEmail?: string | null;
  primaryAddress?: string | null;
  assignedVehicleCount: number;
}

export interface ContactDetailDto extends ContactSummaryDto {
  firstName: string;
  middleName?: string | null;
  lastName: string;
  jobTitle?: string | null;
  licenseNumber?: string | null;
  licenseState?: string | null;
  /** ISO DateOnly string ("YYYY-MM-DD") or null */
  licenseExpirationDate: string | null;
  /** ISO DateOnly string ("YYYY-MM-DD") or null */
  medicalCertExpirationDate: string | null;
  emergencyContactName?: string | null;
  emergencyContactPhone?: string | null;
  notes?: string | null;
  phones: ContactPhoneDto[];
  emails: ContactEmailDto[];
  addresses: ContactAddressDto[];
  vehicleAssignments: VehicleContactAssignmentDto[];
}

export interface ContactUpsertRequest {
  uniqueId?: string | null;
  firstName: string;
  middleName?: string | null;
  lastName: string;
  contactType: ContactType | string;
  status: ContactStatus | string;
  jobTitle?: string | null;
  licenseNumber?: string | null;
  licenseState?: string | null;
  /** ISO DateOnly string ("YYYY-MM-DD") or null */
  licenseExpirationDate?: string | null;
  /** ISO DateOnly string ("YYYY-MM-DD") or null */
  medicalCertExpirationDate?: string | null;
  emergencyContactName?: string | null;
  emergencyContactPhone?: string | null;
  notes?: string | null;
  phones: ContactPhoneDto[];
  emails: ContactEmailDto[];
  addresses: ContactAddressDto[];
  vehicleAssignments: VehicleContactAssignmentDto[];
}

export interface ContactKpiDto {
  totalContacts: number;
  activeDrivers: number;
  licensesExpiringIn30Days: number;
}

export interface ContactQueryFilters {
  q?: string;
  contactType?: string;
  status?: string;
}
