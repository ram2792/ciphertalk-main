import axios from 'axios';

// Use relative URLs by default so production works without extra env config.
// In development, CRA's `proxy` forwards `/api/*` to the backend.
const api = axios.create({
  baseURL: process.env.REACT_APP_SERVER_URL || ''
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('ct_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.clear();
      window.location.href = '/login';
    }
    return Promise.reject(err);
  }
);

export default api;

