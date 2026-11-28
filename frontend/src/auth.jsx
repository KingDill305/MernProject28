import { createContext, useContext, useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { api } from './api.js';

// Logged-in user { id, FirstName, LastName, Role, token }, kept in localStorage.
const KEY = 'quad.user';
const AuthContext = createContext(null);

function load() {
  try {
    const u = JSON.parse(localStorage.getItem(KEY));
    return u && u.token ? u : null; // sessions from before tokens existed must log in again
  } catch {
    return null;
  }
}
function save(u) {
  try {
    if (u) localStorage.setItem(KEY, JSON.stringify(u));
    else localStorage.removeItem(KEY);
  } catch { /* storage blocked */ }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(load);

  const signIn = (u) => { setUser(u); save(u); };
  const signOut = () => { setUser(null); save(null); };

  // Refresh the role once per visit, so an admin granting or revoking
  // club-leader access takes effect without logging out and back in.
  const token = user?.token;
  useEffect(() => {
    if (!token) return;
    let live = true;
    api.me()
      .then((me) => {
        if (!live) return;
        setUser((u) => {
          if (!u) return u;
          const next = { ...u, FirstName: me.FirstName, LastName: me.LastName, Role: me.Role };
          save(next);
          return next;
        });
      })
      .catch((err) => { if (live && err.status === 401) signOut(); });
    return () => { live = false; };
  }, [token]);

  const role = user?.Role || 'student';
  const value = {
    user,
    signIn,
    signOut,
    isAdmin: role === 'admin',
    canCreateClubs: role === 'admin' || role === 'leader',
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);

// Sends logged-out visitors to /login and remembers where they were headed.
export function RequireAuth({ children }) {
  const { user } = useAuth();
  const location = useLocation();
  return user ? children : <Navigate to="/login" replace state={{ from: location.pathname }} />;
}

// Admin pages: logged-out visitors go to /login, everyone else back to /events.
export function RequireAdmin({ children }) {
  const { user, isAdmin } = useAuth();
  const location = useLocation();
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return isAdmin ? children : <Navigate to="/events" replace />;
}
