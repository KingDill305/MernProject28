import { createContext, createElement, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api, setAuthToken } from './api';

// Logged-in user { id, FirstName, LastName, Role, token }, saved so the app stays logged in.
const KEY = 'quad.user';
const AuthContext = createContext(null);

const persist = (u) =>
  (u ? AsyncStorage.setItem(KEY, JSON.stringify(u)) : AsyncStorage.removeItem(KEY)).catch(() => {});

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((str) => {
        const saved = str ? JSON.parse(str) : null;
        if (saved?.token) { setAuthToken(saved.token); setUser(saved); }
        else if (saved) persist(null); // saved before logins had tokens: log in again
      })
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);

  // Refresh the role from the server, so an admin granting or revoking
  // club-leader access shows up without logging out.
  const token = user?.token;
  useEffect(() => {
    if (!token) return;
    api.me()
      .then((me) => setUser((u) => {
        if (!u) return u;
        const next = { ...u, FirstName: me.FirstName, LastName: me.LastName, Role: me.Role };
        persist(next);
        return next;
      }))
      .catch((err) => { if (err.status === 401) signOut(); });
  }, [token]);

  const signIn = async (u) => {
    setAuthToken(u.token);
    setUser(u);
    await persist(u);
  };
  const signOut = async () => {
    setAuthToken(null);
    setUser(null);
    await persist(null);
  };

  const role = user?.Role || 'student';
  const value = {
    user, ready, signIn, signOut,
    isAdmin: role === 'admin',
    canCreateClubs: role === 'admin' || role === 'leader',
  };
  return createElement(AuthContext.Provider, { value }, children);
}

export const useAuth = () => useContext(AuthContext);
