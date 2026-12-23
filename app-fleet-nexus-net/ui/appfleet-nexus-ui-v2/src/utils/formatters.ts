export type CdlComplianceStatus = 'expired' | 'expiring_soon' | 'valid' | 'none';

export type CdlBadgeVariant = 'danger' | 'warning' | 'success' | 'neutral';

export interface CdlComplianceResult {
  status: CdlComplianceStatus;
  label: string;
  badgeVariant: CdlBadgeVariant;
  expirationDate: string | null;
  daysUntilExpiration: number | null;
}

const ISO_DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 86_400_000;
const EXPIRING_SOON_WINDOW_DAYS = 30;

/**
 * Returns 1-2 character uppercase initials from a person's full name.
 */
export function getInitials(
  fullName: string | null | undefined,
  fallback = '??',
): string {
  if (!fullName || !fullName.trim()) {
    return fallback;
  }

  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return fallback;
  }

  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }

  const first = parts[0].charAt(0);
  const last = parts[parts.length - 1].charAt(0);
  return `${first}${last}`.toUpperCase();
}

/**
 * Formats contact type enum values into human-readable display labels.
 */
export function formatContactType(type: string | null | undefined): string {
  if (!type || !type.trim()) {
    return 'Other';
  }

  switch (type.trim()) {
    case 'FleetManager':
      return 'Fleet Manager';
    case 'ResponsibleContact':
      return 'Responsible Contact';
    default:
      return type.trim();
  }
}

/**
 * Formats numeric amounts as USD currency (matching C# `.ToString("C")`).
 */
export function formatCurrency(
  amount: number,
  locale = 'en-US',
  currency = 'USD',
): string {
  if (!Number.isFinite(amount)) {
    return '$0.00';
  }

  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

/**
 * Formats an ISO timestamp string into local short date + time (matching C# `.ToLocalTime().ToString("g")`).
 */
export function formatLocalDateTime(
  isoTimestamp: string | null | undefined,
  locale = 'en-US',
): string {
  if (!isoTimestamp || !isoTimestamp.trim()) {
    return '—';
  }

  const parsed = new Date(isoTimestamp);
  if (Number.isNaN(parsed.getTime())) {
    return '—';
  }

  return new Intl.DateTimeFormat(locale, {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(parsed);
}

function parseIsoDateOnlyToUtcMidnight(value: string): number | null {
  const match = ISO_DATE_ONLY_PATTERN.exec(value.trim());
  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  const utcMs = Date.UTC(year, month - 1, day);
  const check = new Date(utcMs);

  // Guard against calendar overflows like "2026-02-31"
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }

  return utcMs;
}

function getReferenceUtcMidnight(referenceDate?: Date): number {
  const ref = referenceDate ?? new Date();
  return Date.UTC(ref.getUTCFullYear(), ref.getUTCMonth(), ref.getUTCDate());
}

/**
 * Evaluates CDL license compliance (INV-009) by comparing ISO `DateOnly` ("YYYY-MM-DD")
 * strings at UTC midnight to eliminate local-timezone off-by-one shift bugs.
 *
 * Rules:
 * - `null` / empty           -> `none`          ("No License On File")
 * - `exp < today`            -> `expired`       ("CDL Expired (YYYY-MM-DD)")
 * - `today <= exp <= +30d`   -> `expiring_soon` ("CDL Expires Soon (YYYY-MM-DD)")
 * - `exp > +30d`             -> `valid`         ("CDL Valid")
 */
export function getCdlComplianceStatus(
  expirationDate: string | null | undefined,
  referenceDate?: Date,
): CdlComplianceResult {
  if (!expirationDate || !expirationDate.trim()) {
    return {
      status: 'none',
      label: 'No License On File',
      badgeVariant: 'neutral',
      expirationDate: null,
      daysUntilExpiration: null,
    };
  }

  const trimmed = expirationDate.trim();
  const expirationUtcMs = parseIsoDateOnlyToUtcMidnight(trimmed);
  if (expirationUtcMs === null) {
    return {
      status: 'none',
      label: 'No License On File',
      badgeVariant: 'neutral',
      expirationDate: null,
      daysUntilExpiration: null,
    };
  }

  const todayUtcMs = getReferenceUtcMidnight(referenceDate);
  const daysUntilExpiration = Math.round(
    (expirationUtcMs - todayUtcMs) / MS_PER_DAY,
  );

  if (daysUntilExpiration < 0) {
    return {
      status: 'expired',
      label: `CDL Expired (${trimmed})`,
      badgeVariant: 'danger',
      expirationDate: trimmed,
      daysUntilExpiration,
    };
  }

  if (daysUntilExpiration <= EXPIRING_SOON_WINDOW_DAYS) {
    return {
      status: 'expiring_soon',
      label: `CDL Expires Soon (${trimmed})`,
      badgeVariant: 'warning',
      expirationDate: trimmed,
      daysUntilExpiration,
    };
  }

  return {
    status: 'valid',
    label: 'CDL Valid',
    badgeVariant: 'success',
    expirationDate: trimmed,
    daysUntilExpiration,
  };
}
