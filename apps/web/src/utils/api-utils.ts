import { jwtDecode } from "jwt-decode";
import { refreshSessionTokens } from "../api/apolloClient";
import { store } from "../store/store";
import { logout } from "../store/features/auth/authSlice";

export const isTokenExpired = (token: string) => {
  try {
    const decoded: { exp?: number } = jwtDecode(token);
    const currentTime = Date.now() / 1000;
    return !decoded.exp || decoded.exp < currentTime;
  } catch {
    return true;
  }
};

export const refreshToken = async () => {
  const refreshed = await refreshSessionTokens();
  if (!refreshed?.access) {
    store.dispatch(logout());
    return null;
  }
  return refreshed.access;
};
