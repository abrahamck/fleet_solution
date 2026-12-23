export interface VehicleKpiDto {
  totalCount: number;
  activeCount: number;
  maintenanceCount: number;
  inactiveCount: number;
}

export interface MaintenanceKpiDto {
  inCompliance: number;
  comingDue: number;
  outOfCompliance: number;
}

export interface FuelKpiDto {
  totalCost: number;
  averageMpg: number;
  costPerMile: number;
  percentageChange: number;
}

export interface RegistrationKpiDto {
  active: number;
  inProgress: number;
  expiringSoon: number;
  expired: number;
}

export interface DriverKpiDto {
  totalDrivers: number;
  activeDrivers: number;
  expiredLicenses: number;
  averageSafetyScore: number;
}

export interface DashboardKpiDto {
  calculatedAt: string;
  inventory: VehicleKpiDto;
  maintenance: MaintenanceKpiDto;
  fuel: FuelKpiDto;
  registration: RegistrationKpiDto;
  drivers: DriverKpiDto;
}
