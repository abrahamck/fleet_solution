import { z } from 'zod';
import type { ContactAddressDto } from '@/types/contact.types';
import type { VehicleUpsertRequest } from '@/types/vehicle.types';
import { normalizeUsState } from '@/utils/usStates';

const optionalTrimmedString = z
  .string()
  .nullable()
  .optional()
  .transform((val) => {
    const trimmed = val?.trim() ?? '';
    return trimmed.length > 0 ? trimmed : null;
  });

const optionalYearSchema = z.preprocess(
  (value) => {
    if (value === '' || value === null || value === undefined) {
      return null;
    }
    if (typeof value === 'number') {
      return Number.isNaN(value) ? null : value;
    }
    if (typeof value === 'string') {
      const trimmed = value.trim();
      if (!trimmed) {
        return null;
      }
      const parsed = Number(trimmed);
      return Number.isNaN(parsed) ? value : parsed;
    }
    return value;
  },
  z
    .number({ invalid_type_error: 'Please enter a valid year.' })
    .int('Year must be a whole number.')
    .min(1900, 'Please enter a valid year.')
    .max(2100, 'Please enter a valid year.')
    .nullable(),
);

const optionalNormalizedStateSchema = z
  .string()
  .nullable()
  .optional()
  .transform((val) => {
    const normalized = normalizeUsState(val);
    return normalized.length > 0 ? normalized : null;
  })
  .refine((val) => val === null || val.length === 2, {
    message: 'License State must be a 2-letter abbreviation.',
  });

export const vehicleAssignedContactSchema = z.object({
  id: z.string().optional(),
  vehicleId: z.string().optional(),
  vehicleUnitNumber: z.string().nullable().optional(),
  contactId: z.string().min(1, 'Contact is required.'),
  contactFullName: z.string().nullable().optional(),
  associationRole: z.string().min(1).default('Driver'),
  isPrimary: z.boolean().default(false),
  assignedDate: z.string().optional(),
});

export const vehicleSchema = z
  .object({
    unitNumber: z
      .string()
      .trim()
      .min(1, 'Unit Number is required.')
      .max(50, 'Unit Number cannot exceed 50 characters.'),
    vin: optionalTrimmedString,
    make: optionalTrimmedString,
    model: optionalTrimmedString,
    year: optionalYearSchema,
    licensePlate: optionalTrimmedString,
    licenseState: optionalNormalizedStateSchema,
    type: optionalTrimmedString,
    status: z.string().trim().min(1, 'Status is required.').default('Active'),
    assignedContacts: z
      .array(vehicleAssignedContactSchema)
      .min(
        1,
        'At least one contact must be assigned to this vehicle (Invariant I-002).',
      ),
    garageAddressLine1: z.string().optional().default(''),
    garageCity: z.string().optional().default(''),
    garageState: z.string().optional().default(''),
    garagePostalCode: z.string().optional().default(''),
  })
  .superRefine((data, ctx) => {
    const line1 = data.garageAddressLine1.trim();
    const city = data.garageCity.trim();
    const rawState = data.garageState.trim();
    const postalCode = data.garagePostalCode.trim();

    const hasAnyGarageField =
      line1.length > 0 ||
      city.length > 0 ||
      rawState.length > 0 ||
      postalCode.length > 0;

    if (!hasAnyGarageField) {
      return;
    }

    if (!line1) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Garage street address is required.',
        path: ['garageAddressLine1'],
      });
    }

    if (!city) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'City is required for the garage address.',
        path: ['garageCity'],
      });
    }

    if (!rawState) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'State is required for the garage address.',
        path: ['garageState'],
      });
    } else {
      const normalizedState = normalizeUsState(rawState);
      if (normalizedState.length !== 2) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Garage State must be a 2-letter abbreviation (e.g. TX, IL, CA).',
          path: ['garageState'],
        });
      }
    }

    if (!postalCode) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Postal code is required for the garage address.',
        path: ['garagePostalCode'],
      });
    }
  });

export const reassignVehicleSchema = z.object({
  newContactId: z.string().min(1, 'Please select a contact.'),
  associationRole: z.string().min(1).default('Driver'),
  reassignMode: z.enum(['ReplacePrimary', 'AddSecondary']).default('ReplacePrimary'),
});

export type VehicleFormInput = z.input<typeof vehicleSchema>;
export type VehicleFormValues = z.output<typeof vehicleSchema>;
export type ReassignVehicleFormValues = z.infer<typeof reassignVehicleSchema>;

/**
 * Maps validated Vehicle form values into the exact VehicleUpsertRequest DTO
 * expected by POST /api/vehicles and PUT /api/vehicles/{id}.
 */
export function toVehicleUpsertRequest(
  values: VehicleFormValues,
): VehicleUpsertRequest {
  const assignedContacts = values.assignedContacts.map((assignment, index) => ({
    ...assignment,
    vehicleUnitNumber: assignment.vehicleUnitNumber || values.unitNumber,
    isPrimary: values.assignedContacts.some((item) => item.isPrimary)
      ? assignment.isPrimary
      : index === 0,
  }));

  const contactAddresses: ContactAddressDto[] = [];
  if (values.garageAddressLine1.trim()) {
    contactAddresses.push({
      label: 'Garage',
      isPrimary: true,
      addressLine1: values.garageAddressLine1.trim(),
      addressLine2: null,
      addressLine3: null,
      addressLine4: null,
      city: values.garageCity.trim(),
      state: normalizeUsState(values.garageState),
      postalCode: values.garagePostalCode.trim(),
      country: 'USA',
    });
  }

  return {
    unitNumber: values.unitNumber,
    vin: values.vin,
    make: values.make,
    model: values.model,
    year: values.year,
    licensePlate: values.licensePlate,
    licenseState: values.licenseState,
    type: values.type,
    status: values.status,
    assignedContacts,
    contactAddresses,
  };
}
