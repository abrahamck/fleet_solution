import { useId, useMemo, useState } from 'react';
import type { VehicleDto } from '@/types/vehicle.types';
import { VEHICLE_TYPES } from '@/types/vehicle.types';
import { getInitials } from '@/utils/formatters';
import styles from './InventoryPage.module.css';

export interface VehiclesTabProps {
  vehicles: VehicleDto[];
  isLoading: boolean;
  isError: boolean;
  errorMessage?: string | null;
  onRetry: () => void;
  onAdd: () => void;
  onReassign: (vehicle: VehicleDto) => void;
  onEdit: (vehicle: VehicleDto) => void;
  onDelete: (vehicle: VehicleDto) => void;
}

const SKELETON_ROW_COUNT = 5;
const STATUS_OPTIONS = ['Active', 'Maintenance', 'Inactive'] as const;

function includesIgnoreCase(
  value: string | null | undefined,
  needle: string,
): boolean {
  return (value ?? '').toLowerCase().includes(needle);
}

function equalsIgnoreCase(
  value: string | null | undefined,
  expected: string,
): boolean {
  return (value ?? '').toLowerCase() === expected.toLowerCase();
}

function statusBadgeClass(status: string): string {
  switch (status.toLowerCase()) {
    case 'active':
      return styles.badgeActive;
    case 'maintenance':
      return styles.badgeMaintenance;
    default:
      return styles.badgeInactive;
  }
}

function formatMakeModel(vehicle: VehicleDto, emptyLabel: string): string {
  if (!vehicle.make) {
    return emptyLabel;
  }
  return `${vehicle.make} ${vehicle.model ?? ''}`.trim();
}

function formatLicensePlate(vehicle: VehicleDto): string {
  if (!vehicle.licensePlate) {
    return '—';
  }
  return `${vehicle.licensePlate} (${vehicle.licenseState ?? 'N/A'})`;
}

function getPrimaryAssignment(vehicle: VehicleDto) {
  const assignments = vehicle.assignedContacts ?? [];
  if (assignments.length === 0) {
    return null;
  }
  return assignments.find((a) => a.isPrimary) ?? assignments[0];
}

export function VehiclesTab({
  vehicles,
  isLoading,
  isError,
  errorMessage = null,
  onRetry,
  onAdd,
  onReassign,
  onEdit,
  onDelete,
}: VehiclesTabProps) {
  const idPrefix = useId();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState('All');

  const hasActiveFilters =
    search.length > 0 || statusFilter !== 'All' || typeFilter !== 'All';

  const filteredVehicles = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return vehicles.filter((v) => {
      const matchesSearch =
        needle.length === 0 ||
        includesIgnoreCase(v.unitNumber, needle) ||
        includesIgnoreCase(v.vin, needle) ||
        includesIgnoreCase(v.make, needle) ||
        includesIgnoreCase(v.model, needle) ||
        includesIgnoreCase(v.licensePlate, needle);
      const matchesStatus =
        statusFilter === 'All' || equalsIgnoreCase(v.status, statusFilter);
      const matchesType =
        typeFilter === 'All' ||
        (v.type != null && equalsIgnoreCase(v.type, typeFilter));
      return matchesSearch && matchesStatus && matchesType;
    });
  }, [vehicles, search, statusFilter, typeFilter]);

  const handleReset = () => {
    setSearch('');
    setStatusFilter('All');
    setTypeFilter('All');
  };

  if (isLoading) {
    return (
      <div
        className={`${styles.inventoryContentCard} skeleton-row`}
        role="status"
        aria-live="polite"
      >
        <span className="visually-hidden">Loading vehicles...</span>
        {Array.from({ length: SKELETON_ROW_COUNT }, (_, index) => (
          <div key={index} className="skeleton-item" aria-hidden="true" />
        ))}
      </div>
    );
  }

  if (isError) {
    return (
      <div className="premium-empty-state" role="alert">
        <i
          className="bi bi-exclamation-triangle premium-empty-icon"
          aria-hidden="true"
        />
        <h2 className="premium-empty-title">Unable to load vehicles</h2>
        <p className="text-muted mb-3">
          {errorMessage ?? 'Something went wrong while loading your vehicles.'}
        </p>
        <button
          type="button"
          className="btn btn-outline-primary"
          onClick={onRetry}
        >
          <i className="bi bi-arrow-clockwise me-1" aria-hidden="true" />
          Retry
        </button>
      </div>
    );
  }

  const searchId = `${idPrefix}-vehicle-search`;
  const statusId = `${idPrefix}-vehicle-status`;
  const typeId = `${idPrefix}-vehicle-type`;

  return (
    <div className={`${styles.inventoryContentCard} shadow-sm p-4 mb-4`}>
      <div className="row g-3 mb-4 align-items-center">
        <div className="col-md-4">
          <div className="input-group">
            <span className="input-group-text bg-white border-end-0 text-muted">
              <i className="bi bi-search" aria-hidden="true" />
            </span>
            <input
              id={searchId}
              type="text"
              className="form-control border-start-0 ps-0"
              placeholder="Search by Unit, VIN, Plate..."
              aria-label="Search vehicles"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
        </div>

        <div className="col-sm-6 col-md-3">
          <div className="d-flex align-items-center gap-2">
            <label
              htmlFor={statusId}
              className="form-label mb-0 text-muted small text-nowrap"
            >
              Status:
            </label>
            <select
              id={statusId}
              className="form-select"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
            >
              <option value="All">All Statuses</option>
              {STATUS_OPTIONS.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="col-sm-6 col-md-3">
          <div className="d-flex align-items-center gap-2">
            <label
              htmlFor={typeId}
              className="form-label mb-0 text-muted small text-nowrap"
            >
              Type:
            </label>
            <select
              id={typeId}
              className="form-select"
              value={typeFilter}
              onChange={(event) => setTypeFilter(event.target.value)}
            >
              <option value="All">All Types</option>
              {VEHICLE_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="col-auto ms-auto d-flex align-items-center gap-2">
          {hasActiveFilters ? (
            <button
              type="button"
              className="btn btn-outline-secondary btn-sm"
              onClick={handleReset}
            >
              <i className="bi bi-x-circle me-1" aria-hidden="true" />
              Reset
            </button>
          ) : null}
          <button
            type="button"
            className="btn btn-primary d-flex align-items-center gap-2 px-4 py-2 shadow-sm"
            onClick={onAdd}
          >
            <i className="bi bi-plus-lg" aria-hidden="true" />
            Add Vehicle
          </button>
        </div>
      </div>

      {filteredVehicles.length > 0 ? (
        <>
          <div className={styles.tableResponsive}>
            <table className="table table-hover align-middle mb-0">
              <caption className="visually-hidden">Fleet vehicles</caption>
              <thead className="table-light">
                <tr>
                  <th scope="col">Unit #</th>
                  <th scope="col">Make / Model</th>
                  <th scope="col">Type</th>
                  <th scope="col">Assigned Contact(s)</th>
                  <th scope="col">Garage Location</th>
                  <th scope="col">License Plate</th>
                  <th scope="col">Status</th>
                  <th scope="col" className="text-end">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredVehicles.map((vehicle) => {
                  const primary = getPrimaryAssignment(vehicle);
                  const assignedCount = vehicle.assignedContacts?.length ?? 0;
                  const primaryName = primary?.contactFullName ?? 'Driver';
                  return (
                    <tr key={vehicle.id}>
                      <td className="fw-bold text-dark">{vehicle.unitNumber}</td>
                      <td>
                        <div>{formatMakeModel(vehicle, '—')}</div>
                        <div className="text-muted extra-small">
                          Year: {vehicle.year ?? '—'}
                        </div>
                      </td>
                      <td>
                        <span className="badge bg-light text-dark border">
                          {vehicle.type ?? 'General'}
                        </span>
                      </td>
                      <td>
                        {primary ? (
                          <div className="d-flex align-items-center gap-2">
                            <div
                              className={styles.avatarCircleSm}
                              aria-hidden="true"
                            >
                              {getInitials(primaryName)}
                            </div>
                            <div>
                              <span className="small fw-semibold text-dark">
                                {primaryName}
                              </span>
                              <span className="badge bg-light text-muted border extra-small ms-1">
                                {primary.associationRole}
                              </span>
                              {assignedCount > 1 ? (
                                <span className="badge bg-primary bg-opacity-10 text-primary extra-small ms-1">
                                  +{assignedCount - 1}
                                </span>
                              ) : null}
                            </div>
                          </div>
                        ) : (
                          <span className="text-muted small fst-italic">
                            None
                          </span>
                        )}
                      </td>
                      <td>
                        {vehicle.primaryGarageAddress ? (
                          <span
                            className="small truncate-160"
                            title={vehicle.primaryGarageAddress}
                          >
                            <i
                              className="bi bi-geo-alt text-muted me-1"
                              aria-hidden="true"
                            />
                            {vehicle.primaryGarageAddress}
                          </span>
                        ) : (
                          <span className="text-muted small">—</span>
                        )}
                      </td>
                      <td>{formatLicensePlate(vehicle)}</td>
                      <td>
                        <span
                          className={`${styles.badgeStatus} ${statusBadgeClass(vehicle.status)}`}
                        >
                          {vehicle.status}
                        </span>
                      </td>
                      <td className="text-end">
                        <button
                          type="button"
                          className={`${styles.btnIcon} text-secondary me-2`}
                          aria-label="Reassign Driver"
                          title="Reassign Driver"
                          onClick={() => onReassign(vehicle)}
                        >
                          <i
                            className="bi bi-arrow-left-right"
                            aria-hidden="true"
                          />
                        </button>
                        <button
                          type="button"
                          className={`${styles.btnIcon} text-primary me-2`}
                          aria-label="Edit Vehicle"
                          title="Edit Vehicle"
                          onClick={() => onEdit(vehicle)}
                        >
                          <i
                            className="bi bi-pencil-square"
                            aria-hidden="true"
                          />
                        </button>
                        <button
                          type="button"
                          className={`${styles.btnIcon} ${styles.btnIconDanger} text-danger`}
                          aria-label="Delete Vehicle"
                          title="Delete Vehicle"
                          onClick={() => onDelete(vehicle)}
                        >
                          <i className="bi bi-trash3" aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className={styles.mobileCardList}>
            {filteredVehicles.map((vehicle) => {
              const primary = getPrimaryAssignment(vehicle);
              return (
                <div key={vehicle.id} className={styles.vehicleMobileCard}>
                  <div className="d-flex justify-content-between align-items-start mb-2">
                    <div>
                      <h3 className="h5 fw-bold text-dark mb-0">
                        Unit {vehicle.unitNumber}
                      </h3>
                      <span className="text-muted small">
                        {formatMakeModel(vehicle, 'Vehicle')}
                      </span>
                    </div>
                    <span
                      className={`${styles.badgeStatus} ${statusBadgeClass(vehicle.status)}`}
                    >
                      {vehicle.status}
                    </span>
                  </div>
                  <div className="d-flex gap-2 mb-2 flex-wrap">
                    <span className="badge bg-light text-dark border small">
                      {vehicle.type ?? 'General'}
                    </span>
                    {vehicle.licensePlate ? (
                      <span className="badge bg-light text-muted border small">
                        Plate: {vehicle.licensePlate}
                      </span>
                    ) : null}
                  </div>
                  {primary ? (
                    <div className="small text-muted mb-2">
                      <i
                        className="bi bi-person-badge me-1"
                        aria-hidden="true"
                      />{' '}
                      Contact:{' '}
                      <strong className="text-dark">
                        {primary.contactFullName ?? 'Assigned'}
                      </strong>{' '}
                      ({primary.associationRole})
                    </div>
                  ) : null}
                  <div className="d-flex justify-content-end gap-2 border-top pt-2">
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-primary d-flex align-items-center gap-1"
                      aria-label={`Reassign Unit ${vehicle.unitNumber}`}
                      onClick={() => onReassign(vehicle)}
                    >
                      <i className="bi bi-arrow-left-right" aria-hidden="true" />
                      Reassign
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-secondary d-flex align-items-center gap-1"
                      aria-label={`Edit Unit ${vehicle.unitNumber}`}
                      onClick={() => onEdit(vehicle)}
                    >
                      <i className="bi bi-pencil-fill" aria-hidden="true" />
                      Edit
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-danger d-flex align-items-center gap-1"
                      aria-label={`Delete Unit ${vehicle.unitNumber}`}
                      onClick={() => onDelete(vehicle)}
                    >
                      <i className="bi bi-trash3-fill" aria-hidden="true" />
                      Delete
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      ) : (
        <div className="text-center py-5">
          <div className="display-4 mb-3" aria-hidden="true">
            🔍
          </div>
          <h2 className="h4 fw-semibold text-dark">No Vehicles Found</h2>
          <p className="text-muted max-w-400 mx-auto">
            We couldn&apos;t find any vehicles matching your search or filters.
            Adjust your criteria or add a new vehicle.
          </p>
        </div>
      )}
    </div>
  );
}
