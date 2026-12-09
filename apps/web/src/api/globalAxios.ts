import axios from "axios";
import { getAccessToken } from "./tokenStore";
import { isTokenExpired, refreshToken } from "../utils/api-utils";

export const globalAxios = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL,
  withCredentials: true,
  headers: {
    "X-API-Key": process.env.NEXT_PUBLIC_API_KEY,
    "Content-Type": "application/json",
  },
});

globalAxios.interceptors.request.use(async (config) => {
  if (
    config?.url?.includes("/api/auth/token/refresh/") ||
    config?.url?.includes("/api/auth/logout/")
  ) {
    return config;
  }

  let accessToken = getAccessToken();

  if (accessToken && isTokenExpired(accessToken)) {
    accessToken = await refreshToken();
  }

  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }

  return config;
});

globalAxios.interceptors.response.use(
  (response) => response,
  (error) => Promise.reject(error),
);
