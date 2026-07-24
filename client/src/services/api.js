import axios from "axios";

const baseURL = import.meta.env.VITE_API_URL || "/api";

export const api = axios.create({ baseURL });

api.interceptors.request.use((config) => {
  const raw = localStorage.getItem("docly.user");
  if (raw) {
    try {
      const user = JSON.parse(raw);
      if (user?.id) {
        config.headers["x-user-id"] = user.id;
      }
    } catch {
      // ignore malformed local storage value
    }
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const message =
      error.response?.data?.error || error.message || "Something went wrong. Please try again.";
    return Promise.reject(new Error(message));
  }
);
