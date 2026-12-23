import { Link, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '@/auth/AuthContext';
import styles from './MainLayout.module.css';
import { NavMenu } from './NavMenu';

export function MainLayout() {
  const { isAuthenticated, userEmail, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <div className={styles.page}>
      {isAuthenticated ? (
        <aside className={styles.sidebar} aria-label="Sidebar navigation">
          <NavMenu />
        </aside>
      ) : null}

      <main className={styles.main}>
        <header className={`${styles.topRow} ps-0 pe-4`}>
          <div className="d-flex align-items-center">
            <Link
              to="/"
              className="d-flex align-items-center text-decoration-none m-0"
            >
              <img
                src="/images/logo_name.png"
                alt="FleetNexus"
                className={styles.mainBrandName}
              />
            </Link>
          </div>
          <div className="d-flex align-items-center">
            {isAuthenticated ? (
              <>
                <span className="text-muted me-3 d-none d-sm-inline-block">
                  <i className="bi bi-person-circle me-1" aria-hidden="true" />{' '}
                  {userEmail}
                </span>
                <button
                  type="button"
                  className="btn btn-sm btn-outline-secondary"
                  onClick={handleLogout}
                >
                  <i
                    className="bi bi-box-arrow-right me-1"
                    aria-hidden="true"
                  />{' '}
                  Log Out
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="btn btn-sm btn-outline-primary me-2"
                >
                  <i
                    className="bi bi-box-arrow-in-right me-1"
                    aria-hidden="true"
                  />{' '}
                  Sign In
                </Link>
                <Link to="/signup" className="btn btn-sm btn-primary">
                  <i className="bi bi-person-plus me-1" aria-hidden="true" />{' '}
                  Sign Up
                </Link>
              </>
            )}
          </div>
        </header>

        <article className={`content px-4 ${styles.article}`}>
          <Outlet />
        </article>
      </main>
    </div>
  );
}
