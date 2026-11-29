import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth.jsx';

export default function TopBar() {
  const { user, signOut, isAdmin } = useAuth();
  const navigate = useNavigate();
  return (
    <header className="topbar">
      <Link to="/events" className="brand">Quad</Link>
      <nav className="topbar-nav" aria-label="Main">
        <NavLink to="/events" end>Events</NavLink>
        <NavLink to="/clubs">Clubs</NavLink>
        {isAdmin && <NavLink to="/admin">Admin</NavLink>}
      </nav>
      <div className="topbar-actions">
        {user ? (
          <>
            <span className="topbar-name">{user.FirstName}</span>
            {user.Role && user.Role !== 'student' && <span className="pill pill-host topbar-role">{user.Role === 'admin' ? 'Admin' : 'Club Leader'}</span>}
            <button type="button" className="btn btn-quiet btn-sm" onClick={() => { signOut(); navigate('/login'); }}>
              Log Out
            </button>
          </>
        ) : (
          <Link to="/login" className="btn btn-quiet btn-sm">Log In</Link>
        )}
      </div>
    </header>
  );
}
