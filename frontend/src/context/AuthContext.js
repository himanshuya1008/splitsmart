import React, { createContext, useContext, useState, useEffect } from 'react';
import { getMe, logout as apiLogout } from '../utils/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user,    setUser]    = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('ss_token');
    if (token) {
      getMe()
        .then(r => setUser(r.data))
        .catch(() => localStorage.removeItem('ss_token'))
        .finally(() => setLoading(false));
    } else { setLoading(false); }
  }, []);

  function loginUser(token, userData) {
    localStorage.setItem('ss_token', token);
    setUser(userData);
  }

  async function logoutUser() {
    try { await apiLogout(); } catch {}
    localStorage.removeItem('ss_token');
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, loading, loginUser, logoutUser, setUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
