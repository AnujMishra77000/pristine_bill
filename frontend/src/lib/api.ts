import axios from "axios";

export const billingApi = axios.create({
  baseURL: `${import.meta.env.VITE_DJANGO_URL || "http://localhost:8000"}/api/v1`,
});
