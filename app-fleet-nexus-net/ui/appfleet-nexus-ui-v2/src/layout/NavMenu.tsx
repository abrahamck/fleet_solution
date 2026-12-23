import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '@/auth/AuthContext';
import styles from './NavMenu.module.css';

export function NavMenu() {
  const [isCollapsed, setIsCollapsed] = useState(true);
  const { isAuthenticated, userEmail, logout } = useAuth();
  const navigate = useNavigate();

  const toggleNavMenu = () => {
    setIsCollapsed((prev) => !prev);
  };

  const closeNavMenu = () => {
    setIsCollapsed(true);
  };

  const handleLogout = () => {
    setIsCollapsed(true);
    logout();
    navigate('/');
  };

  const getNavLinkClass = ({ isActive }: { isActive: boolean }): string =>
    `${styles.navLink} ${isActive ? styles.active : ''}`.trim();

  return (
    <>
      <div
        className={`${styles.topRow} ps-0 pe-4 py-0 navbar navbar-light bg-white border-bottom`}
      >
        <div className="container-fluid px-0 d-flex align-items-center justify-content-between">
          <Link
            className={`navbar-brand d-flex align-items-center ${styles.navbarBrand}`}
            to="/"
            onClick={closeNavMenu}
          >
            <img
              src="/images/logo.png"
              alt="FleetNexus Logo"
              className={styles.navbarBrandLogo}
            />
          </Link>
          <button
            type="button"
            title="Navigation menu"
            aria-label="Toggle navigation"
            aria-expanded={!isCollapsed}
            aria-controls="sidebar-nav-menu"
            className={`navbar-toggler border-0 ${styles.navbarToggler}`}
            onClick={toggleNavMenu}
          >
            <span className="navbar-toggler-icon" />
          </button>
        </div>
      </div>

      <div
        id="sidebar-nav-menu"
        className={`${isCollapsed ? styles.collapse : ''} ${styles.navScrollable}`.trim()}
      >
        <nav className="nav flex-column" aria-label="Main navigation">
          <div className={`${styles.navItem} px-3`}>
            <NavLink
              to="/"
              end
              className={getNavLinkClass}
              onClick={closeNavMenu}
            >
              <span
                className={`${styles.bi} ${styles.biHouseDoorFillNavMenu}`}
                aria-hidden="true"
              />
              Home
            </NavLink>
          </div>

          {isAuthenticated ? (
            <>
              <div className={`${styles.navItem} px-3`}>
                <NavLink
                  to="/inventory"
                  className={getNavLinkClass}
                  onClick={closeNavMenu}
                >
                  <span
                    className={`${styles.bi} ${styles.biCollectionFillNavMenu}`}
                    aria-hidden="true"
                  />
                  Inventory
                </NavLink>
              </div>

              <div
                className={`${styles.navItem} px-3 d-sm-none border-top border-secondary mt-3 pt-3`}
              >
                <div className="px-3 mb-2 small text-light text-truncate">
                  <i className="bi bi-person-circle me-1" aria-hidden="true" />{' '}
                  {userEmail}
                </div>
                <button
                  type="button"
                  className={`btn btn-link ${styles.navLink} w-100 text-start text-danger text-decoration-none`}
                  onClick={handleLogout}
                >
                  <i
                    className="bi bi-box-arrow-right me-2"
                    aria-hidden="true"
                  />
                  Log Out
                </button>
              </div>
            </>
          ) : (
            <>
              <div
                className={`${styles.navItem} px-3 d-sm-none border-top border-secondary mt-3 pt-3`}
              >
                <NavLink
                  to="/login"
                  className={getNavLinkClass}
                  onClick={closeNavMenu}
                >
                  <i
                    className="bi bi-box-arrow-in-right me-2"
                    aria-hidden="true"
                  />
                  Sign In
                </NavLink>
              </div>
              <div className={`${styles.navItem} px-3 d-sm-none`}>
                <NavLink
                  to="/signup"
                  className={getNavLinkClass}
                  onClick={closeNavMenu}
                >
                  <i className="bi bi-person-plus me-2" aria-hidden="true" />
                  Sign Up
                </NavLink>
              </div>
            </>
          )}
        </nav>
      </div>
    </>
  );
}
