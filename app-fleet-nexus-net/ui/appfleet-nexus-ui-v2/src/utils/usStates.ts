export interface UsStateOption {
  readonly name: string;
  readonly code: string;
}

/**
 * 50 US states + District of Columbia ported 1:1 from Blazor VehicleDialog.razor StateNameToAbbr.
 */
export const US_STATES: readonly UsStateOption[] = [
  { name: 'Alabama', code: 'AL' },
  { name: 'Alaska', code: 'AK' },
  { name: 'Arizona', code: 'AZ' },
  { name: 'Arkansas', code: 'AR' },
  { name: 'California', code: 'CA' },
  { name: 'Colorado', code: 'CO' },
  { name: 'Connecticut', code: 'CT' },
  { name: 'Delaware', code: 'DE' },
  { name: 'District of Columbia', code: 'DC' },
  { name: 'Florida', code: 'FL' },
  { name: 'Georgia', code: 'GA' },
  { name: 'Hawaii', code: 'HI' },
  { name: 'Idaho', code: 'ID' },
  { name: 'Illinois', code: 'IL' },
  { name: 'Indiana', code: 'IN' },
  { name: 'Iowa', code: 'IA' },
  { name: 'Kansas', code: 'KS' },
  { name: 'Kentucky', code: 'KY' },
  { name: 'Louisiana', code: 'LA' },
  { name: 'Maine', code: 'ME' },
  { name: 'Maryland', code: 'MD' },
  { name: 'Massachusetts', code: 'MA' },
  { name: 'Michigan', code: 'MI' },
  { name: 'Minnesota', code: 'MN' },
  { name: 'Mississippi', code: 'MS' },
  { name: 'Missouri', code: 'MO' },
  { name: 'Montana', code: 'MT' },
  { name: 'Nebraska', code: 'NE' },
  { name: 'Nevada', code: 'NV' },
  { name: 'New Hampshire', code: 'NH' },
  { name: 'New Jersey', code: 'NJ' },
  { name: 'New Mexico', code: 'NM' },
  { name: 'New York', code: 'NY' },
  { name: 'North Carolina', code: 'NC' },
  { name: 'North Dakota', code: 'ND' },
  { name: 'Ohio', code: 'OH' },
  { name: 'Oklahoma', code: 'OK' },
  { name: 'Oregon', code: 'OR' },
  { name: 'Pennsylvania', code: 'PA' },
  { name: 'Rhode Island', code: 'RI' },
  { name: 'South Carolina', code: 'SC' },
  { name: 'South Dakota', code: 'SD' },
  { name: 'Tennessee', code: 'TN' },
  { name: 'Texas', code: 'TX' },
  { name: 'Utah', code: 'UT' },
  { name: 'Vermont', code: 'VT' },
  { name: 'Virginia', code: 'VA' },
  { name: 'Washington', code: 'WA' },
  { name: 'West Virginia', code: 'WV' },
  { name: 'Wisconsin', code: 'WI' },
  { name: 'Wyoming', code: 'WY' },
] as const;

const STATE_NAME_TO_CODE = new Map<string, string>(
  US_STATES.map((entry) => [entry.name.toLowerCase(), entry.code]),
);

const VALID_STATE_CODES = new Set<string>(US_STATES.map((entry) => entry.code));

/**
 * Normalizes a US state full name or abbreviation to uppercase 2-letter USPS code.
 * Example: "Texas" -> "TX", "tx" -> "TX", "District of Columbia" -> "DC".
 */
export function normalizeUsState(input: string | null | undefined): string {
  if (!input) {
    return '';
  }

  const trimmed = input.trim();
  if (!trimmed) {
    return '';
  }

  const mapped = STATE_NAME_TO_CODE.get(trimmed.toLowerCase());
  if (mapped) {
    return mapped;
  }

  return trimmed.toUpperCase();
}

/**
 * Checks whether a value (code or full state name) maps to a valid 2-letter US state or DC code.
 */
export function isValidUsStateCode(code: string | null | undefined): boolean {
  if (!code) {
    return false;
  }

  const normalized = code.trim().toUpperCase();
  return VALID_STATE_CODES.has(normalized);
}
