import { createContext, useContext, useEffect, useRef, useState } from 'react';
import {
  api,
  refreshAccessToken,
  setAccessToken,
  setSessionExpiredHandler
} from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const bootstrapStarted = useRef(false);

  useEffect(() => {
    setSessionExpiredHandler(() => setUser(null));

    // React.StrictMode replays effects in development. Do not refresh twice.
    if (!bootstrapStarted.current) {
      bootstrapStarted.current = true;

      refreshAccessToken()
        .then(data => setUser(data.user))
        .catch(() => setUser(null))
        .finally(() => setLoading(false));
    }

    return () => setSessionExpiredHandler(null);
  }, []);

  async function login(email, password) {
    const { data } = await api.post('/auth/login', { email, password });
    setAccessToken(data.accessToken);
    setUser(data.user);
    return data.user;
  }

  async function register(payload) {
    const { data } = await api.post('/auth/register', payload);
    setAccessToken(data.accessToken);
    setUser(data.user);
    return data.user;
  }

  async function logout() {
    try {
      await api.post('/auth/logout');
    } catch {
      // The local session must still be cleared if the API is unavailable.
    } finally {
      setAccessToken(null);
      setUser(null);
    }
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, setUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
