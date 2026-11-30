import axios from "axios";

/**
 * Shared axios instance for the DU-DEMS REST API.
 * Override the endpoint with the VITE_API_URL environment variable.
 */
export const API_BASE_URL = import.meta.env.VITE_API_URL ?? "http://localhost:8000/api/v1";

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  headers: { "Content-Type": "application/json" }
});

// Attach the (demo) bearer token when one is available.
api.interceptors.request.use(config => {
  const token = localStorage.getItem("dudems.token");
  if (token) config.headers.set("Authorization", `Bearer ${token}`);
  return config;
});

// Normalise API errors into a readable Error instance.
api.interceptors.response.use(
  response => response,
  error => {
    // A 401 means the stored token is missing/expired (e.g. an old demo token).
    // Drop the local session and notify the app so it returns to sign-in.
    if (error?.response?.status === 401) {
      localStorage.removeItem("dudems.token");
      localStorage.removeItem("dudems.auth");
      window.dispatchEvent(new Event("dudems:unauthorized"));
    }
    const data = error?.response?.data;
    let message: string | undefined = data?.detail;
    if (!message && data && typeof data === "object") {
      // DRF returns field errors like { "password": ["This password is too short..."] }
      const parts: string[] = [];
      for (const [key, value] of Object.entries(data)) {
        const list = Array.isArray(value) ? value : [value];
        for (const item of list) {
          if (typeof item === "string") parts.push(key === "non_field_errors" ? item : `${key}: ${item}`);
        }
      }
      message = parts.join(" ") || undefined;
    }
    return Promise.reject(new Error(message ?? error?.message ?? "Unexpected API error"));
  }
);
