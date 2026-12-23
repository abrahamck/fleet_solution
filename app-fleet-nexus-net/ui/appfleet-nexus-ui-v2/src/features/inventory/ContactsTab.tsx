import { useId, useMemo, useState } from 'react';
import type { ContactKpiDto, ContactSummaryDto } from '@/types/contact.types';
import { formatContactType, getInitials } from '@/utils/formatters';
import styles from './InventoryPage.module.css';

export interface ContactsTabProps {
  contacts: ContactSummaryDto[];
  kpis?: ContactKpiDto;
  isLoading: boolean;
  isError: boolean;
  errorMessage?: string | null;
  onRetry: () => void;
  onAdd: () => void;
  onEdit: (contact: ContactSummaryDto) => void;
  onDelete: (contact: ContactSummaryDto) => void;
}

const SKELETON_ROW_COUNT = 5;

const CONTACT_TYPE_FILTERS: ReadonlyArray<{ value: string; label: string }> = [
  { value: 'Driver', label: 'Drivers' },
  { value: 'FleetManager', label: 'Fleet Managers' },
  { value: 'Vendor', label: 'Vendors' },
  { value: 'Customer', label: 'Customers' },
  { value: 'Other', label: 'Other' },
];

function equalsIgnoreCase(
  value: string | null | undefined,
  expected: string,
): boolean {
  return (value ?? '').toLowerCase() === expected.toLowerCase();
}

function typeBadgeClass(contactType: string): string {
  switch (contactType.toLowerCase()) {
    case 'driver':
      return styles.badgeTypeDriver;
    case 'fleetmanager':
      return styles.badgeTypeFleetmanager;
    case 'vendor':
      return styles.badgeTypeVendor;
    case 'customer':
      return styles.badgeTypeCustomer;
    default:
      return styles.badgeTypeOther;
  }
}

function statusBadgeClass(status: string): string {
  return status.toLowerCase() === 'active'
    ? styles.badgeActive
    : styles.badgeInactive;
}

export function ContactsTab({
  contacts,
  kpis,
  isLoading,
  isError,
  errorMessage = null,
  onRetry,
  onAdd,
  onEdit,
  onDelete,
}: ContactsTabProps) {
  const idPrefix = useId();
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');

  const hasActiveFilters =
    search.length > 0 || typeFilter !== 'All' || statusFilter !== 'All';

  const filteredContacts = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return contacts.filter((c) => {
      const matchesSearch =
        needle.length === 0 ||
        c.fullName.toLowerCase().includes(needle) ||
        (c.uniqueId ?? '').toLowerCase().includes(needle);
      const matchesType =
        typeFilter === 'All' || equalsIgnoreCase(c.contactType, typeFilter);
      const matchesStatus =
        statusFilter === 'All' || equalsIgnoreCase(c.status, statusFilter);
      return matchesSearch && matchesType && matchesStatus;
    });
  }, [contacts, search, typeFilter, statusFilter]);

  const handleReset = () => {
    setSearch('');
    setTypeFilter('All');
    setStatusFilter('All');
  };

  if (isLoading) {
    return (
      <div
        className={`${styles.inventoryContentCard} skeleton-row`}
        role="status"
        aria-live="polite"
      >
        <span className="visually-hidden">Loading contacts...</span>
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
        <h2 className="premium-empty-title">Unable to load contacts</h2>
        <p className="text-muted mb-3">
          {errorMessage ?? 'Something went wrong while loading your contacts.'}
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

  const searchId = `${idPrefix}-contact-search`;
  const typeId = `${idPrefix}-contact-type`;
  const statusId = `${idPrefix}-contact-status`;

  return (
    <>
      <div className="row g-3 mb-4">
        <div className="col-md-4">
          <div className={styles.kpiCard}>
            <div
              className={`${styles.kpiIconBox} bg-primary bg-opacity-10 text-primary`}
            >
              <i className="bi bi-people-fill" aria-hidden="true" />
            </div>
            <div>
              <div className="text-muted small fw-semibold">Total Contacts</div>
              <div className="h3 fw-bold text-dark mb-0">
                {kpis?.totalContacts ?? contacts.length}
              </div>
            </div>
          </div>
        </div>
        <div className="col-md-4">
          <div className={styles.kpiCard}>
            <div
              className={`${styles.kpiIconBox} bg-success bg-opacity-10 text-success`}
            >
              <i className="bi bi-person-badge-fill" aria-hidden="true" />
            </div>
            <div>
              <div className="text-muted small fw-semibold">Active Drivers</div>
              <div className="h3 fw-bold text-dark mb-0">
                {kpis?.activeDrivers ?? 0}
              </div>
            </div>
          </div>
        </div>
        <div className="col-md-4">
          <div className={styles.kpiCard}>
            <div
              className={`${styles.kpiIconBox} bg-warning bg-opacity-10 text-warning`}
            >
              <i className="bi bi-shield-exclamation" aria-hidden="true" />
            </div>
            <div>
              <div className="text-muted small fw-semibold">
                Expiring Licenses (30d)
              </div>
              <div className="h3 fw-bold text-dark mb-0">
                {kpis?.licensesExpiringIn30Days ?? 0}
              </div>
            </div>
          </div>
        </div>
      </div>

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
                placeholder="Search by name, ID, job..."
                aria-label="Search contacts"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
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
                {CONTACT_TYPE_FILTERS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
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
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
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
              <i className="bi bi-person-plus-fill" aria-hidden="true" />
              Add Contact
            </button>
          </div>
        </div>

        {filteredContacts.length > 0 ? (
          <>
            <div className={styles.tableResponsive}>
              <table className="table table-hover align-middle mb-0">
                <caption className="visually-hidden">Directory contacts</caption>
                <thead className="table-light">
                  <tr>
                    <th scope="col">Contact</th>
                    <th scope="col">Type</th>
                    <th scope="col">Primary Phone</th>
                    <th scope="col">Primary Email</th>
                    <th scope="col">Primary Address</th>
                    <th scope="col">Vehicles</th>
                    <th scope="col">Status</th>
                    <th scope="col" className="text-end">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredContacts.map((contact) => (
                    <tr key={contact.id}>
                      <td>
                        <div className="d-flex align-items-center gap-3">
                          <div className={styles.avatarCircle} aria-hidden="true">
                            {getInitials(contact.fullName)}
                          </div>
                          <div>
                            <div className="fw-bold text-dark">
                              {contact.fullName}
                            </div>
                            <div className="text-muted small">
                              {contact.uniqueId?.trim()
                                ? `ID: ${contact.uniqueId}`
                                : 'ID: —'}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span
                          className={`${styles.badgeType} ${typeBadgeClass(contact.contactType)}`}
                        >
                          {formatContactType(contact.contactType)}
                        </span>
                      </td>
                      <td>
                        {contact.primaryPhone?.trim() ? (
                          <span className="small text-nowrap">
                            <i
                              className="bi bi-telephone me-1 text-muted"
                              aria-hidden="true"
                            />
                            {contact.primaryPhone}
                          </span>
                        ) : (
                          <span className="text-muted small">—</span>
                        )}
                      </td>
                      <td>
                        {contact.primaryEmail?.trim() ? (
                          <span className="small">
                            <i
                              className="bi bi-envelope me-1 text-muted"
                              aria-hidden="true"
                            />
                            {contact.primaryEmail}
                          </span>
                        ) : (
                          <span className="text-muted small">—</span>
                        )}
                      </td>
                      <td>
                        {contact.primaryAddress?.trim() ? (
                          <span
                            className="small truncate-180"
                            title={contact.primaryAddress}
                          >
                            <i
                              className="bi bi-geo-alt me-1 text-muted"
                              aria-hidden="true"
                            />
                            {contact.primaryAddress}
                          </span>
                        ) : (
                          <span className="text-muted small">—</span>
                        )}
                      </td>
                      <td>
                        <span
                          className="badge bg-light text-dark border"
                          title="Assigned vehicles"
                        >
                          <i
                            className="bi bi-truck me-1 text-primary"
                            aria-hidden="true"
                          />
                          {contact.assignedVehicleCount}
                        </span>
                      </td>
                      <td>
                        <span
                          className={`${styles.badgeStatus} ${statusBadgeClass(contact.status)}`}
                        >
                          {contact.status}
                        </span>
                      </td>
                      <td className="text-end">
                        <button
                          type="button"
                          className={`${styles.btnIcon} text-primary me-2`}
                          aria-label="Edit Contact"
                          title="Edit Contact"
                          onClick={() => onEdit(contact)}
                        >
                          <i
                            className="bi bi-pencil-square"
                            aria-hidden="true"
                          />
                        </button>
                        <button
                          type="button"
                          className={`${styles.btnIcon} ${styles.btnIconDanger} text-danger`}
                          aria-label="Delete Contact"
                          title="Delete Contact"
                          onClick={() => onDelete(contact)}
                        >
                          <i className="bi bi-trash3" aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className={styles.mobileCardList}>
              {filteredContacts.map((contact) => (
                <div key={contact.id} className={styles.mobileCard}>
                  <div className="d-flex justify-content-between align-items-start mb-2">
                    <div className="d-flex align-items-center gap-2">
                      <div className={styles.avatarCircle} aria-hidden="true">
                        {getInitials(contact.fullName)}
                      </div>
                      <div>
                        <h3 className="h6 fw-bold text-dark mb-0">
                          {contact.fullName}
                        </h3>
                        <span className="text-muted small">
                          {formatContactType(contact.contactType)}
                        </span>
                      </div>
                    </div>
                    <span
                      className={`${styles.badgeStatus} ${statusBadgeClass(contact.status)}`}
                    >
                      {contact.status}
                    </span>
                  </div>
                  <div className="small text-muted mb-2">
                    {contact.primaryPhone?.trim() ? (
                      <div>
                        <i className="bi bi-telephone me-1" aria-hidden="true" />{' '}
                        {contact.primaryPhone}
                      </div>
                    ) : null}
                    {contact.primaryEmail?.trim() ? (
                      <div>
                        <i className="bi bi-envelope me-1" aria-hidden="true" />{' '}
                        {contact.primaryEmail}
                      </div>
                    ) : null}
                  </div>
                  <div className="d-flex justify-content-end gap-2 border-top pt-2">
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-secondary d-flex align-items-center gap-1"
                      aria-label={`Edit ${contact.fullName}`}
                      onClick={() => onEdit(contact)}
                    >
                      <i className="bi bi-pencil-fill" aria-hidden="true" />
                      Edit
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-danger d-flex align-items-center gap-1"
                      aria-label={`Delete ${contact.fullName}`}
                      onClick={() => onDelete(contact)}
                    >
                      <i className="bi bi-trash3-fill" aria-hidden="true" />
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        ) : (
          <div className="text-center py-5">
            <div className="display-4 mb-3" aria-hidden="true">
              🪪
            </div>
            <h2 className="h4 fw-semibold text-dark">No Contacts Found</h2>
            <p className="text-muted max-w-400 mx-auto">
              We couldn&apos;t find any contacts matching your search or
              filters. Adjust your criteria or add a new contact.
            </p>
          </div>
        )}
      </div>
    </>
  );
}
