import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { apolloClient, clearSessionStorage, refreshSessionTokens } from "../../../api/apolloClient";
import { GET_USER_INFO, LOGOUT_MUTATION } from "../../../api/queries";
import { getAccessToken, setAccessToken } from "../../../api/tokenStore";

interface AuthState {
  isLoggedIn: boolean;
  sessionChecked: boolean;
  user?: Record<string, unknown>;
  error?: unknown;
}

const initialState: AuthState = {
  isLoggedIn: false,
  sessionChecked: false,
  user: undefined,
  error: undefined,
};

export const getUserInfo = createAsyncThunk(
  "auth/getUserInfo",
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await apolloClient.query<{ me: Record<string, unknown> }>({
        query: GET_USER_INFO,
        fetchPolicy: "network-only",
      });
      return data?.me;
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Failed to load user";
      return rejectWithValue({ error: message });
    }
  },
);

export const hydrateSession = createAsyncThunk(
  "auth/hydrateSession",
  async (_, { rejectWithValue }) => {
    try {
      if (!getAccessToken()) {
        const refreshed = await refreshSessionTokens();
        if (!refreshed?.access) {
          return rejectWithValue({ error: "No active session" });
        }
      }

      const { data } = await apolloClient.query<{ me: Record<string, unknown> }>({
        query: GET_USER_INFO,
        fetchPolicy: "network-only",
      });

      if (!data?.me) {
        return rejectWithValue({ error: "Session user not found" });
      }

      return data.me;
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Session verification failed";
      return rejectWithValue({ error: message });
    }
  },
);

export const logoutSession = createAsyncThunk(
  "auth/logoutSession",
  async (_, { dispatch }) => {
    try {
      await apolloClient.mutate({ mutation: LOGOUT_MUTATION });
    } catch {
      // Proceed with local cleanup even if backend session already expired
    } finally {
      await apolloClient.clearStore().catch(() => undefined);
      dispatch(logout());
    }
  },
);

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    loginSuccess(state, action) {
      const user = action?.payload?.user;
      const accessToken = action?.payload?.access ?? action?.payload?.accessToken;

      if (typeof window !== "undefined") {
        localStorage.setItem("role", user?.is_superuser ? "admin" : "user");
      }

      setAccessToken(accessToken);
      state.isLoggedIn = true;
      state.sessionChecked = true;
      state.user = user;
      state.error = undefined;
    },

    loginFailure(state, action) {
      state.error = action.payload;
    },

    logout(state) {
      clearSessionStorage();
      state.isLoggedIn = false;
      state.sessionChecked = true;
      state.user = undefined;
      state.error = undefined;

      if (typeof window !== "undefined" && window.location.pathname !== "/login") {
        window.location.replace("/login");
      }
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(getUserInfo.fulfilled, (state, action) => {
        state.user = action.payload;
        state.isLoggedIn = Boolean(action.payload);
        state.sessionChecked = true;
        state.error = undefined;
      })
      .addCase(getUserInfo.rejected, (state, action) => {
        state.error = action.payload;
      })
      .addCase(hydrateSession.fulfilled, (state, action) => {
        state.user = action.payload;
        state.isLoggedIn = true;
        state.sessionChecked = true;
        state.error = undefined;
      })
      .addCase(hydrateSession.rejected, (state, action) => {
        clearSessionStorage();
        state.user = undefined;
        state.isLoggedIn = false;
        state.sessionChecked = true;
        state.error = action.payload;
      });
  },
});

export const { loginSuccess, loginFailure, logout } = authSlice.actions;
export default authSlice.reducer;
