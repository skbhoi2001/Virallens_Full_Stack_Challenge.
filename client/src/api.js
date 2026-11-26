import axios from 'axios';

export const TOKEN_KEY = 'token';
/** Fired on window when the API rejects the stored token; AuthContext listens and signs out. */
export const AUTH_EXPIRED_EVENT = 'auth:expired';

// localStorage can throw (private mode, blocked storage) — never let that crash the app.
export const tokenStore = {
  get: () => {
    try {
      return localStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  },
  set: (t) => {
    try {
      localStorage.setItem(TOKEN_KEY, t);
    } catch {
      /* ignore */
    }
  },
  clear: () => {
    try {
      localStorage.removeItem(TOKEN_KEY);
    } catch {
      /* ignore */
    }
  },
};

// VITE_API_URL is baked in at build time. The localhost fallback is for `npm run dev` only;
// production builds without it fail in vite.config.js.
const baseURL = (import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:5000' : '')).replace(/\/+$/, '');

const api = axios.create({ baseURL, timeout: 60000 });

api.interceptors.request.use((config) => {
  const token = tokenStore.get();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Single place that handles an invalid/expired token: any 401 (including /auth/me) clears it
// and signs the user out. Login/signup 401s are just "wrong password" and are left to the form.
api.interceptors.response.use(
  (res) => res,
  (err) => {
    const url = err.config?.url || '';
    const isCredentialCheck = url.startsWith('/auth/login') || url.startsWith('/auth/signup');
    if (err.response?.status === 401 && !isCredentialCheck) {
      tokenStore.clear();
      window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
    }
    return Promise.reject(err);
  }
);

/** Pulls a human-readable message out of an Axios error. */
export function errorMessage(err, fallback = 'Something went wrong. Please try again.') {
  if (err.response?.data?.error) return err.response.data.error;
  if (err.code === 'ECONNABORTED') return 'The request timed out. Please try again.';
  if (!err.response) return 'Cannot reach the server. Check your connection.';
  return fallback;
}

export default api;
