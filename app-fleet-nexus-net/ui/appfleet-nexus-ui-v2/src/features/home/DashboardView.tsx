import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useDashboardKpisQuery } from '@/api/dashboard.api';
import { formatCurrency, formatLocalDateTime } from '@/utils/formatters';

export function DashboardView() {
  const { data, isLoading, isFetching, isError, error, refetch } =
    useDashboardKpisQuery();
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showFeatureToast = (featureName: string) => {
    setToastMessage(
      `The '${featureName}' module is currently under active development for our upcoming release. Stay tuned!`,
    );
  };

  const dismissToast = () => {
    setToastMessage(null);
  };

  return (
    <div className="dashboard-container animate-fade-in">
      {/* Header Section */}
      <div className="row align-items-center mb-4 g-3">
        <div className="col-sm">
          <h1 className="display-6 fw-bold text-dark mb-1">Fleet Dashboard</h1>
          <p className="text-muted mb-0">
            {data ? (
              <span>Calculated: {formatLocalDateTime(data.calculatedAt)}</span>
            ) : (
              <span>Loading metrics...</span>
            )}
          </p>
        </div>
        <div className="col-sm-auto">
          <button
            type="button"
            className="btn btn-outline-secondary btn-sm rounded-pill px-3"
            onClick={() => {
              void refetch();
            }}
            disabled={isFetching}
          >
            {isFetching ? (
              <>
                <span
                  className="spinner-border spinner-border-sm me-1"
                  role="status"
                  aria-hidden="true"
                />
                <span>Refreshing...</span>
              </>
            ) : (
              <>
                <i className="bi bi-arrow-clockwise me-1" aria-hidden="true" />
                <span>Refresh Data</span>
              </>
            )}
          </button>
        </div>
      </div>

      {toastMessage ? (
        <div
          className="alert alert-modern alert-modern-info max-w-700 mx-auto mb-4 animate-fade-in"
          role="status"
        >
          <i
            className="bi bi-info-circle-fill text-primary fs-5"
            aria-hidden="true"
          />
          <div className="d-flex justify-content-between w-100 align-items-center gap-2">
            <span>{toastMessage}</span>
            <button
              type="button"
              className="btn-close btn-close-sm"
              aria-label="Dismiss notification"
              onClick={dismissToast}
            />
          </div>
        </div>
      ) : null}

      {isLoading && !data ? (
        <div
          className="dashboard-grid"
          aria-busy="true"
          aria-label="Loading fleet metrics"
        >
          {[0, 1, 2, 3, 4].map((index) => (
            <div
              key={index}
              className="kpi-tile-card loading-skeleton kpi-skeleton-card"
            >
              <div className="skeleton-line skeleton-line-sm" />
              <div className="skeleton-line skeleton-line-lg" />
              <div className="skeleton-line skeleton-line-md" />
            </div>
          ))}
        </div>
      ) : isError && !data ? (
        <div className="premium-empty-state" role="alert">
          <div className="premium-empty-icon text-danger">
            <i className="bi bi-exclamation-triangle-fill" aria-hidden="true" />
          </div>
          <h2 className="premium-empty-title">Failed to Load Dashboard</h2>
          <p className="premium-empty-desc">
            {error instanceof Error
              ? error.message
              : 'Failed to load dashboard data. Please try again.'}
          </p>
          <button
            type="button"
            className="btn btn-primary rounded-pill px-4"
            onClick={() => {
              void refetch();
            }}
          >
            <i className="bi bi-arrow-clockwise me-1" aria-hidden="true" /> Try
            Again
          </button>
        </div>
      ) : data ? (
        <div className="dashboard-grid">
          {/* Tile 1: Fleet Inventory */}
          <section className="kpi-tile-card" aria-label="Inventory KPI">
            <div className="kpi-accent-bar accent-cobalt" />
            <div className="d-flex justify-content-between align-items-start mb-3">
              <h2 className="h5 kpi-title text-muted fw-semibold mb-0">
                Inventory
              </h2>
              <span className="kpi-icon-wrapper bg-cobalt-light text-primary">
                <i className="bi bi-truck" aria-hidden="true" />
              </span>
            </div>

            {data.inventory.totalCount === 0 ? (
              <div className="kpi-empty-content py-2">
                <h3 className="h6 fw-bold mb-1">No vehicles in fleet</h3>
                <p className="small text-muted mb-3">
                  Add your first vehicle to get started.
                </p>
                <Link
                  to="/inventory"
                  className="btn btn-sm btn-primary rounded-pill w-100"
                >
                  <i className="bi bi-plus-circle me-1" aria-hidden="true" />{' '}
                  Add Vehicle
                </Link>
              </div>
            ) : (
              <>
                <div className="kpi-value-wrapper mb-3">
                  <div className="kpi-display-value">
                    {data.inventory.totalCount}
                  </div>
                  <span className="small text-muted">Total Vehicles</span>
                </div>
                <div className="kpi-breakdown-row border-top pt-2">
                  <div className="d-flex justify-content-between small text-muted mb-1">
                    <span>Active</span>
                    <span className="fw-bold text-dark">
                      {data.inventory.activeCount}
                    </span>
                  </div>
                  <div className="d-flex justify-content-between small text-muted mb-1">
                    <span>In Shop</span>
                    <span className="fw-bold text-warning">
                      {data.inventory.maintenanceCount}
                    </span>
                  </div>
                  <div className="d-flex justify-content-between small text-muted">
                    <span>Inactive</span>
                    <span className="fw-bold text-secondary">
                      {data.inventory.inactiveCount}
                    </span>
                  </div>
                </div>
                <div className="kpi-action-row mt-3 border-top pt-2 text-end">
                  <Link to="/inventory" className="kpi-action-link">
                    <span>Manage Fleet</span>{' '}
                    <i className="bi bi-arrow-right" aria-hidden="true" />
                  </Link>
                </div>
              </>
            )}
          </section>

          {/* Tile 2: Maintenance Status */}
          <section className="kpi-tile-card" aria-label="Maintenance KPI">
            <div className="kpi-accent-bar accent-amber" />
            <div className="d-flex justify-content-between align-items-start mb-3">
              <h2 className="h5 kpi-title text-muted fw-semibold mb-0">
                Maintenance
              </h2>
              <span className="kpi-icon-wrapper bg-amber-light text-warning">
                <i className="bi bi-wrench" aria-hidden="true" />
              </span>
            </div>

            {data.inventory.totalCount === 0 ? (
              <div className="kpi-empty-content py-4 text-center">
                <i
                  className="bi bi-clipboard-x text-muted display-6 mb-2 d-block"
                  aria-hidden="true"
                />
                <span className="small text-muted">No schedule active</span>
              </div>
            ) : (
              <>
                <div className="kpi-value-wrapper mb-3">
                  <div className="kpi-display-value text-warning">
                    {data.maintenance.inCompliance} /{' '}
                    {data.maintenance.comingDue} /{' '}
                    {data.maintenance.outOfCompliance}
                  </div>
                  <span className="small text-muted">
                    In Compliance / Due / Overdue
                  </span>
                </div>
                <div className="kpi-breakdown-row border-top pt-2">
                  <div className="d-flex justify-content-between small text-muted mb-1">
                    <span>In Compliance</span>
                    <span className="badge bg-success-light text-success rounded-pill px-2 py-1">
                      {data.maintenance.inCompliance}
                    </span>
                  </div>
                  <div className="d-flex justify-content-between small text-muted mb-1">
                    <span>Coming Due</span>
                    <span className="badge bg-warning-light text-warning rounded-pill px-2 py-1">
                      {data.maintenance.comingDue}
                    </span>
                  </div>
                  <div className="d-flex justify-content-between small text-muted">
                    <span>Out of Compliance</span>
                    <span className="badge bg-danger-light text-danger rounded-pill px-2 py-1">
                      {data.maintenance.outOfCompliance}
                    </span>
                  </div>
                </div>
                <div className="kpi-action-row mt-3 border-top pt-2 text-end">
                  <button
                    type="button"
                    className="kpi-action-link border-0 bg-transparent p-0"
                    onClick={() => showFeatureToast('Service Schedule')}
                  >
                    <span>View Schedule</span>{' '}
                    <i className="bi bi-arrow-right" aria-hidden="true" />
                  </button>
                </div>
              </>
            )}
          </section>

          {/* Tile 3: Fuel Costs */}
          <section className="kpi-tile-card" aria-label="Fuel KPI">
            <div className="kpi-accent-bar accent-green" />
            <div className="d-flex justify-content-between align-items-start mb-3">
              <h2 className="h5 kpi-title text-muted fw-semibold mb-0">Fuel</h2>
              <span className="kpi-icon-wrapper bg-green-light text-success">
                <i className="bi bi-fuel-pump" aria-hidden="true" />
              </span>
            </div>

            {data.inventory.totalCount === 0 || data.fuel.totalCost === 0 ? (
              <div className="kpi-empty-content py-2">
                <h3 className="h6 fw-bold mb-1">No fuel logs</h3>
                <p className="small text-muted mb-3">
                  Add fuel receipts to monitor costs.
                </p>
                <button
                  type="button"
                  className="btn btn-sm btn-outline-success rounded-pill w-100"
                  onClick={() => showFeatureToast('Log Fuel Form')}
                >
                  <i className="bi bi-plus-circle me-1" aria-hidden="true" />{' '}
                  Log Fuel
                </button>
              </div>
            ) : (
              <>
                <div className="kpi-value-wrapper mb-3">
                  <div className="kpi-display-value text-success">
                    {formatCurrency(data.fuel.totalCost)}
                  </div>
                  <span className="small text-muted">
                    This Month&rsquo;s Spending
                  </span>
                </div>
                <div className="kpi-breakdown-row border-top pt-2">
                  <div className="d-flex justify-content-between small text-muted mb-1">
                    <span>Average Mileage</span>
                    <span className="fw-bold text-dark">
                      {data.fuel.averageMpg.toFixed(1)} MPG
                    </span>
                  </div>
                  <div className="d-flex justify-content-between small text-muted mb-1">
                    <span>Cost Per Mile</span>
                    <span className="fw-bold text-dark">
                      {formatCurrency(data.fuel.costPerMile)}
                    </span>
                  </div>
                  <div className="d-flex justify-content-between small text-muted">
                    <span>vs. Last Month</span>
                    <span
                      className={`fw-bold ${data.fuel.percentageChange <= 0 ? 'text-success' : 'text-danger'}`}
                    >
                      {data.fuel.percentageChange > 0 ? '+' : ''}
                      {data.fuel.percentageChange.toFixed(1)}%
                    </span>
                  </div>
                </div>
                <div className="kpi-action-row mt-3 border-top pt-2 text-end">
                  <button
                    type="button"
                    className="kpi-action-link border-0 bg-transparent p-0"
                    onClick={() => showFeatureToast('Fuel Log Book')}
                  >
                    <span>Fuel Transactions</span>{' '}
                    <i className="bi bi-arrow-right" aria-hidden="true" />
                  </button>
                </div>
              </>
            )}
          </section>

          {/* Tile 4: Registration Status */}
          <section className="kpi-tile-card" aria-label="Registration KPI">
            <div className="kpi-accent-bar accent-purple" />
            <div className="d-flex justify-content-between align-items-start mb-3">
              <h2 className="h5 kpi-title text-muted fw-semibold mb-0">
                Registration
              </h2>
              <span className="kpi-icon-wrapper bg-purple-light text-purple">
                <i className="bi bi-card-heading" aria-hidden="true" />
              </span>
            </div>

            {data.inventory.totalCount === 0 ? (
              <div className="kpi-empty-content py-4 text-center">
                <i
                  className="bi bi-calendar-x text-muted display-6 mb-2 d-block"
                  aria-hidden="true"
                />
                <span className="small text-muted">
                  No registrations logged
                </span>
              </div>
            ) : (
              <>
                <div className="kpi-value-wrapper mb-3">
                  <div className="kpi-display-value text-purple">
                    {data.registration.active} / {data.registration.inProgress}
                  </div>
                  <span className="small text-muted">Active / In Progress</span>
                </div>
                <div className="kpi-breakdown-row border-top pt-2">
                  <div className="d-flex justify-content-between small text-muted mb-1">
                    <span>Active &amp; Compliant</span>
                    <span className="fw-bold text-dark">
                      {data.registration.active}
                    </span>
                  </div>
                  <div className="d-flex justify-content-between small text-muted mb-1">
                    <span>In Progress</span>
                    <span className="fw-bold text-warning">
                      {data.registration.inProgress}
                    </span>
                  </div>
                  <div className="d-flex justify-content-between small text-muted mb-1">
                    <span>Expiring Soon</span>
                    <span className="fw-bold text-warning">
                      {data.registration.expiringSoon}
                    </span>
                  </div>
                  <div className="d-flex justify-content-between small text-muted">
                    <span>Expired</span>
                    <span className="fw-bold text-danger">
                      {data.registration.expired}
                    </span>
                  </div>
                </div>
                <div className="kpi-action-row mt-3 border-top pt-2 text-end">
                  <button
                    type="button"
                    className="kpi-action-link border-0 bg-transparent p-0"
                    onClick={() => showFeatureToast('Registration Tracker')}
                  >
                    <span>Renewals</span>{' '}
                    <i className="bi bi-arrow-right" aria-hidden="true" />
                  </button>
                </div>
              </>
            )}
          </section>

          {/* Tile 5: Drivers & Safety */}
          <section className="kpi-tile-card" aria-label="Drivers & Safety KPI">
            <div className="kpi-accent-bar accent-teal" />
            <div className="d-flex justify-content-between align-items-start mb-3">
              <h2 className="h5 kpi-title text-muted fw-semibold mb-0">
                Drivers &amp; Safety
              </h2>
              <span className="kpi-icon-wrapper bg-teal-light text-teal">
                <i className="bi bi-people" aria-hidden="true" />
              </span>
            </div>

            {data.inventory.totalCount === 0 ||
            data.drivers.totalDrivers === 0 ? (
              <div className="kpi-empty-content py-2">
                <h3 className="h6 fw-bold mb-1">No drivers assigned</h3>
                <p className="small text-muted mb-3">
                  Link drivers to track licensing and safety.
                </p>
                <button
                  type="button"
                  className="btn btn-sm btn-outline-info rounded-pill w-100"
                  onClick={() => showFeatureToast('Onboard Driver Form')}
                >
                  <i className="bi bi-person-plus me-1" aria-hidden="true" />{' '}
                  Add Driver
                </button>
              </div>
            ) : (
              <>
                <div className="kpi-value-wrapper mb-3">
                  <div className="kpi-display-value text-teal">
                    {data.drivers.totalDrivers}
                  </div>
                  <span className="small text-muted">Total Active Drivers</span>
                </div>
                <div className="kpi-breakdown-row border-top pt-2">
                  <div className="d-flex justify-content-between small text-muted mb-1">
                    <span>Average Score</span>
                    <span className="badge rounded-pill px-2 py-1 badge-teal-light">
                      {data.drivers.averageSafetyScore}%
                    </span>
                  </div>
                  <div className="d-flex justify-content-between small text-muted mb-1">
                    <span>Active Operators</span>
                    <span className="fw-bold text-dark">
                      {data.drivers.activeDrivers}
                    </span>
                  </div>
                  <div className="d-flex justify-content-between small text-muted">
                    <span>License Expirations</span>
                    <span className="fw-bold text-success">
                      {data.drivers.expiredLicenses}
                    </span>
                  </div>
                </div>
                <div className="kpi-action-row mt-3 border-top pt-2 text-end">
                  <button
                    type="button"
                    className="kpi-action-link border-0 bg-transparent p-0"
                    onClick={() => showFeatureToast('Driver Profiles')}
                  >
                    <span>View Roster</span>{' '}
                    <i className="bi bi-arrow-right" aria-hidden="true" />
                  </button>
                </div>
              </>
            )}
          </section>
        </div>
      ) : null}
    </div>
  );
}
