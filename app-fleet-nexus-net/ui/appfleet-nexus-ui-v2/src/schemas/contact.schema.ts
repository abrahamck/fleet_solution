import { z } from 'zod';
import type { ContactUpsertRequest } from '@/types/contact.types';
import { normalizeUsState } from '@/utils/usStates';

const ISO_DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function optionalTrimmedMax(maxLength: number, label: string) {
  return z
    .string()
    .nullable()
    .optional()
    .transform((val) => {
      const trimmed = val?.trim() ?? '';
      return trimmed.length > 0 ? trimmed : null;
    })
    .refine((val) => val === null || val.length <= maxLength, {
      message: `${label} cannot exceed ${maxLength} characters.`,
    });
}

const optionalIsoDateOnlySchema = z
  .string()
  .nullable()
  .optional()
  .transform((val) => {
    const trimmed = val?.trim() ?? '';
    return trimmed.length > 0 ? trimmed : null;
  })
  .refine(
    (val) => {
      if (val === null) {
        return true;
      }
      if (!ISO_DATE_ONLY_REGEX.test(val)) {
        return false;
      }
      const [yearStr, monthStr, dayStr] = val.split('-');
      const year = Number(yearStr);
      const month = Number(monthStr);
      const day = Number(dayStr);
      const parsed = new Date(Date.UTC(year, month - 1, day));
      return (
        parsed.getUTCFullYear() === year &&
        parsed.getUTCMonth() === month - 1 &&
        parsed.getUTCDate() === day
      );
    },
    {
      message: 'Date must be in YYYY-MM-DD format.',
    },
  );

const optionalLicenseStateSchema = z
  .string()
  .nullable()
  .optional()
  .transform((val) => {
    const normalized = normalizeUsState(val);
    return normalized.length > 0 ? normalized : null;
  })
  .refine((val) => val === null || val.length === 2, {
    message: 'License State must be a 2-letter abbreviation (e.g. TX, CA).',
  });

export const contactPhoneSchema = z.object({
  id: z.string().optional(),
  label: z.string().nullable().optional().default('Mobile'),
  isPrimary: z.boolean().default(false),
  phoneNumber: z
    .string()
    .trim()
    .min(1, 'Phone number is required.')
    .max(30, 'Phone number cannot exceed 30 characters.'),
});

/**
 * Form email row schema: allows blank rows (filtered out prior to submit)
 * while validating format and length on any non-blank entry.
 */
export const contactEmailEntrySchema = z
  .object({
    id: z.string().optional(),
    label: z.string().nullable().optional().default('Work'),
    isPrimary: z.boolean().default(false),
    emailAddress: z.string().trim().default(''),
  })
  .superRefine((entry, ctx) => {
    if (!entry.emailAddress) {
      return;
    }
    if (entry.emailAddress.length > 256) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Email Address cannot exceed 256 characters.',
        path: ['emailAddress'],
      });
      return;
    }
    const emailCheck = z.string().email().safeParse(entry.emailAddress);
    if (!emailCheck.success) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Please enter a valid email address.',
        path: ['emailAddress'],
      });
    }
  });

export const contactAddressSchema = z.object({
  id: z.string().optional(),
  label: z.string().nullable().optional().default('Home'),
  isPrimary: z.boolean().default(false),
  addressLine1: z
    .string()
    .trim()
    .min(1, 'Street address is required.')
    .max(200, 'Address Line 1 cannot exceed 200 characters.'),
  addressLine2: optionalTrimmedMax(200, 'Address Line 2'),
  addressLine3: optionalTrimmedMax(200, 'Address Line 3'),
  addressLine4: optionalTrimmedMax(200, 'Address Line 4'),
  city: z
    .string()
    .trim()
    .min(1, 'City is required.')
    .max(100, 'City cannot exceed 100 characters.'),
  state: z
    .string()
    .trim()
    .min(1, 'State is required.')
    .transform((val) => normalizeUsState(val))
    .refine((val) => val.length === 2, {
      message: 'State must be a 2-letter abbreviation (e.g. TX, CA, NY).',
    }),
  postalCode: z
    .string()
    .trim()
    .min(1, 'Postal code is required.')
    .max(20, 'Postal code cannot exceed 20 characters.'),
  country: z.string().trim().min(1).default('USA'),
});

export const contactVehicleAssignmentSchema = z.object({
  id: z.string().optional(),
  vehicleId: z.string().min(1),
  vehicleUnitNumber: z.string().nullable().optional(),
  contactId: z.string().default(''),
  contactFullName: z.string().nullable().optional(),
  associationRole: z.string().min(1).default('Driver'),
  isPrimary: z.boolean().default(false),
  assignedDate: z.string().optional(),
});

// Step 1: Identity
export const contactStep1Schema = z.object({
  uniqueId: optionalTrimmedMax(50, 'UniqueId'),
  firstName: z
    .string()
    .trim()
    .min(1, 'First Name is required.')
    .max(100, 'First Name cannot exceed 100 characters.'),
  middleName: optionalTrimmedMax(100, 'Middle Name'),
  lastName: z
    .string()
    .trim()
    .min(1, 'Last Name is required.')
    .max(100, 'Last Name cannot exceed 100 characters.'),
  contactType: z
    .string()
    .trim()
    .min(1, 'Contact Type is required.')
    .default('Driver'),
  status: z.string().trim().min(1, 'Status is required.').default('Active'),
  jobTitle: optionalTrimmedMax(200, 'Job Title'),
});

// Step 2: Phones (Invariant I-001: >= 1 phone required)
export const contactStep2Schema = z.object({
  phones: z
    .array(contactPhoneSchema)
    .min(1, 'At least one phone number is required (Invariant I-001).'),
});

// Step 3: Addresses (Invariant I-001: >= 1 address required) & optional Emails
export const contactStep3Schema = z.object({
  addresses: z
    .array(contactAddressSchema)
    .min(1, 'At least one postal address is required (Invariant I-001).'),
  emails: z.array(contactEmailEntrySchema).default([]),
});

// Step 4: Compliance & Emergency Contact
export const contactStep4Schema = z.object({
  licenseNumber: optionalTrimmedMax(50, 'License Number'),
  licenseState: optionalLicenseStateSchema,
  licenseExpirationDate: optionalIsoDateOnlySchema,
  medicalCertExpirationDate: optionalIsoDateOnlySchema,
  emergencyContactName: optionalTrimmedMax(200, 'Emergency Contact Name'),
  emergencyContactPhone: optionalTrimmedMax(30, 'Emergency Contact Phone'),
});

// Full Contact Upsert Schema (Steps 1-5)
export const contactUpsertSchema = contactStep1Schema
  .merge(contactStep2Schema)
  .merge(contactStep3Schema)
  .merge(contactStep4Schema)
  .extend({
    notes: optionalTrimmedMax(4000, 'Notes'),
    vehicleAssignments: z.array(contactVehicleAssignmentSchema).default([]),
  });

export type ContactFormInput = z.input<typeof contactUpsertSchema>;
export type ContactFormValues = z.output<typeof contactUpsertSchema>;

function ensureSinglePrimary<T extends { isPrimary: boolean }>(
  items: T[],
): T[] {
  if (items.length === 0) {
    return items;
  }
  const hasPrimary = items.some((item) => item.isPrimary);
  if (!hasPrimary) {
    return items.map((item, idx) => ({ ...item, isPrimary: idx === 0 }));
  }
  let keptFirst = false;
  return items.map((item) => {
    if (item.isPrimary && !keptFirst) {
      keptFirst = true;
      return item;
    }
    return { ...item, isPrimary: false };
  });
}

/**
 * Maps validated Contact form values into the exact ContactUpsertRequest DTO
 * expected by POST /api/contacts and PUT /api/contacts/{id}.
 * Filters out blank optional emails and ensures single primary per collection.
 */
export function toContactUpsertRequest(
  values: ContactFormValues,
): ContactUpsertRequest {
  const nonEmptyEmails = values.emails
    .filter((entry) => entry.emailAddress.trim().length > 0)
    .map((entry) => ({
      ...entry,
      emailAddress: entry.emailAddress.trim(),
    }));

  return {
    uniqueId: values.uniqueId,
    firstName: values.firstName,
    middleName: values.middleName,
    lastName: values.lastName,
    contactType: values.contactType,
    status: values.status,
    jobTitle: values.jobTitle,
    licenseNumber: values.licenseNumber,
    licenseState: values.licenseState,
    licenseExpirationDate: values.licenseExpirationDate,
    medicalCertExpirationDate: values.medicalCertExpirationDate,
    emergencyContactName: values.emergencyContactName,
    emergencyContactPhone: values.emergencyContactPhone,
    notes: values.notes,
    phones: ensureSinglePrimary(values.phones),
    emails: ensureSinglePrimary(nonEmptyEmails),
    addresses: ensureSinglePrimary(values.addresses),
    vehicleAssignments: values.vehicleAssignments,
  };
}
