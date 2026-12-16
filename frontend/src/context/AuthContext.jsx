import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import api from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [admin, setAdmin] = useState(null);
  const [checking, setChecking] = useState(Boolean(localStorage.getItem('current_admin_token')));

  useEffect(() => {
    if (!localStorage.getItem('current_admin_token')) return;
    api.get('/auth/me').then(({ data }) => setAdmin(data.admin)).catch(() => {
      localStorage.removeItem('current_admin_token');
    }).finally(() => setChecking(false));
  }, []);

  const value = useMemo(() => ({
    admin,
    checking,
    async login(email, password) {
      const { data } = await api.post('/auth/login', { email, password });
      localStorage.setItem('current_admin_token', data.token);
      setAdmin(data.admin);
    },
    setProfile(profile) {
      setAdmin(profile);
    },
    logout() {
      localStorage.removeItem('current_admin_token');
      setAdmin(null);
    },
  }), [admin, checking]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
