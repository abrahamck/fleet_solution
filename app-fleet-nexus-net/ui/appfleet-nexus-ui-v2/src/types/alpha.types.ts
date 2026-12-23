export interface RegisterAlphaRequest {
  email: string;
  roadblocks: string[];
  customRoadblock?: string | null;
}

export interface RegisterAlphaResponse {
  success: boolean;
}

export interface RoadblockOption {
  value: string;
  title: string;
  description: string;
  icon: string;
  iconAccentClass: string;
}

export const ALPHA_ROADBLOCK_OPTIONS: readonly RoadblockOption[] = [
  {
    value: 'High Costs',
    title: 'High Costs',
    description:
      "Existing software is too expensive or bloated with enterprise features you don't use.",
    icon: '💸',
    iconAccentClass: 'text-danger',
  },
  {
    value: 'Complexity',
    title: 'Complexity',
    description:
      'Interface is hard to navigate and difficult to train team members and drivers on.',
    icon: '🌀',
    iconAccentClass: 'text-warning',
  },
  {
    value: 'Maintenance',
    title: 'Maintenance',
    description:
      'Tracking oil changes, repairs, service schedules, and downtime is a headache.',
    icon: '🔧',
    iconAccentClass: 'text-primary',
  },
  {
    value: 'Fuel Tracking',
    title: 'Fuel Tracking',
    description:
      'Messy manual receipts, tracking mileage, and preventing fuel card leakage.',
    icon: '⛽',
    iconAccentClass: 'text-success',
  },
  {
    value: 'Driver Safety',
    title: 'Driver Safety',
    description:
      'Monitoring driver behaviors like speeding or harsh braking to reduce risks.',
    icon: '🛑',
    iconAccentClass: 'text-info',
  },
  {
    value: 'Telematics',
    title: 'Telematics/GPS',
    description:
      'Installing and paying for complex GPS tracking devices across all your vehicles.',
    icon: '📡',
    iconAccentClass: 'text-secondary',
  },
  {
    value: 'Recalls',
    title: 'Manufacturer Recalls',
    description:
      'Missing critical safety recall notices and service updates for your vehicles.',
    icon: '⚠️',
    iconAccentClass: 'text-warning',
  },
  {
    value: 'Registration Renewals',
    title: 'Registration Renewals',
    description:
      'Missing vehicle registration renewals, inspections, or emissions test dates.',
    icon: '📅',
    iconAccentClass: 'text-primary',
  },
  {
    value: 'Insurance Tracking',
    title: 'Insurance Tracking',
    description:
      'Keeping track of active insurance cards, policies, and renewing compliance documents.',
    icon: '🪪',
    iconAccentClass: 'text-success',
  },
  {
    value: 'Other',
    title: 'Other Challenge',
    description:
      'Something else is your biggest pain point? Select this and tell us about it below.',
    icon: '📝',
    iconAccentClass: 'text-muted',
  },
] as const;
