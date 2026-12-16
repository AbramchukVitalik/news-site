import axios from 'axios';

export const api = axios.create({
  baseURL: '/api',
  withCredentials: true
});

let accessToken = null;
let refreshPromise = null;
let sessionExpiredHandler = null;

export function setAccessToken(token) {
  accessToken = token;
}

export function setSessionExpiredHandler(handler) {
  sessionExpiredHandler = handler;
}

/**
 * Refresh is shared by application bootstrap and all concurrent 401 responses.
 * The endpoint uses the httpOnly refresh cookie and is intentionally called
 * outside the configured axios instance to avoid interceptor recursion.
 */
export function refreshAccessToken() {
  if (!refreshPromise) {
    refreshPromise = axios.post('/api/auth/refresh', null, {
      withCredentials: true
    })
      .then(({ data }) => {
        setAccessToken(data.accessToken);
        return data;
      })
      .catch(error => {
        setAccessToken(null);
        sessionExpiredHandler?.();
        throw error;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }

  return refreshPromise;
}

api.interceptors.request.use(config => {
  if (accessToken) {
    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${accessToken}`;
  }

  return config;
});

api.interceptors.response.use(
  response => response,
  async error => {
    const original = error.config;
    const isAuthRequest = String(original?.url || '').includes('/auth/');

    if (error.response?.status !== 401 || !original || original._retry || isAuthRequest) {
      return Promise.reject(error);
    }

    original._retry = true;

    try {
      const data = await refreshAccessToken();
      original.headers = original.headers || {};
      original.headers.Authorization = `Bearer ${data.accessToken}`;
      return api(original);
    } catch {
      return Promise.reject(error);
    }
  }
);
