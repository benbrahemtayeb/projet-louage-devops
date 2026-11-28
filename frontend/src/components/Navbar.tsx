import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  FaBars,
  FaChevronDown,
  FaCog,
  FaFlag,
  FaHistory,
  FaSignInAlt,
  FaSignOutAlt,
  FaStar,
  FaTaxi,
  FaTicketAlt,
  FaTimes,
  FaUser,
  FaUserPlus,
} from 'react-icons/fa';
import { useAuth } from '../auth/useAuth';
import '../css/Navbar.css';

const links = [
  { label: 'Louages', href: '/#louages' },
  { label: 'Carte', href: '/#carte' },
  { label: 'Comment ça marche', href: '/#comment' },
];

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const accountRef = useRef<HTMLDivElement>(null);
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const visibleLinks = user?.role === 'driver' || user?.role === 'manager' || user?.role === 'admin' ? [] : links;

  useEffect(() => {
    function closeAccountMenu(event: MouseEvent) {
      if (!accountRef.current?.contains(event.target as Node)) setAccountOpen(false);
    }

    document.addEventListener('mousedown', closeAccountMenu);
    return () => document.removeEventListener('mousedown', closeAccountMenu);
  }, []);

  function logout() {
    signOut();
    setAccountOpen(false);
    setOpen(false);
    navigate('/');
  }

  return (
    <header className="navbar">
      <div className="container navbar-inner">
      <Link to={user?.role === 'driver' ? '/driver/trips' : user?.role === 'manager' ? '/manager' : user?.role === 'admin' ? '/admin' : '/'} className="brand" onClick={() => setOpen(false)}>
          <FaTaxi />
          <span>Louagi</span>
        </Link>

        <nav className={`nav-links ${open ? 'open' : ''}`}>
          {visibleLinks.map((l) => (
            <a key={l.href} href={l.href} onClick={() => setOpen(false)}>
              {l.label}
            </a>
          ))}
          <div className="nav-auth-mobile">
            {user ? (
              <>
                <Link to="/profile" className="btn-outline" onClick={() => setOpen(false)}>
                  <FaUser /> Profil
                </Link>
                <button className="btn-solid" onClick={logout}>
                  <FaSignOutAlt /> Déconnexion
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="btn-outline" onClick={() => setOpen(false)}>
                  <FaSignInAlt /> Connexion
                </Link>
                <Link to="/register" className="btn-solid" onClick={() => setOpen(false)}>
                  <FaUserPlus /> Inscription
                </Link>
              </>
            )}
          </div>
        </nav>

        <div className="nav-auth">
          {user ? (
            <>
              <div className="account-menu" ref={accountRef}>
                <button
                  type="button"
                  className="nav-user"
                  aria-expanded={accountOpen}
                  aria-haspopup="menu"
                  onClick={() => setAccountOpen((value) => !value)}
                >
                  <FaUser /> {user.firstName} <FaChevronDown className="account-chevron" />
                </button>
                {accountOpen && (
                  <div className="account-dropdown" role="menu">
                    <Link to="/profile" role="menuitem" onClick={() => setAccountOpen(false)}>
                      <FaUser /> Mon profil
                    </Link>
                    {user.role === 'passenger' && (
                      <Link to="/bookings" role="menuitem" onClick={() => setAccountOpen(false)}>
                        <FaTicketAlt /> Mes réservations
                      </Link>
                    )}
                    {user.role === 'driver' && (
                      <>
                        <Link to="/driver/trips" role="menuitem" onClick={() => setAccountOpen(false)}>
                          <FaTaxi /> Mon louage
                        </Link>
                        <Link to="/driver/reviews" role="menuitem" onClick={() => setAccountOpen(false)}>
                          <FaStar /> Mes avis
                        </Link>
                        <Link to="/driver/history" role="menuitem" onClick={() => setAccountOpen(false)}>
                          <FaHistory /> Historique
                        </Link>
                      </>
                    )}
                    {user.role === 'manager' && (
                      <Link to="/manager" role="menuitem" onClick={() => setAccountOpen(false)}>
                        <FaTaxi /> Ma station
                      </Link>
                    )}
                    {user.role === 'admin' && (
                      <Link to="/admin" role="menuitem" onClick={() => setAccountOpen(false)}>
                        <FaCog /> Administration
                      </Link>
                    )}
                    {user.role !== 'admin' && (
                      <Link to="/my-reports" role="menuitem" onClick={() => setAccountOpen(false)}>
                        <FaFlag /> Mes signalements
                      </Link>
                    )}
                    <button type="button" role="menuitem" onClick={logout}>
                      <FaSignOutAlt /> Déconnexion
                    </button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
              <Link to="/login" className="btn-outline">
                <FaSignInAlt /> Connexion
              </Link>
              <Link to="/register" className="btn-solid">
                <FaUserPlus /> Inscription
              </Link>
            </>
          )}
        </div>

        <button
          className="menu-toggle"
          aria-label="Menu"
          onClick={() => setOpen((o) => !o)}
        >
          {open ? <FaTimes /> : <FaBars />}
        </button>
      </div>
    </header>
  );
}
