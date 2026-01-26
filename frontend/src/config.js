// API Configuration
// Use environment variable in production, fallback to localhost for development
const getApiUrl = () => {
  // In production (built app), use relative URL or environment variable
  if (import.meta.env.PROD) {
    return import.meta.env.VITE_API_URL || '/api';
  }
  // In development, use localhost
  return import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
};

export const API_URL = getApiUrl();
