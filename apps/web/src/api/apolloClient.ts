import { ApolloClient, InMemoryCache, createHttpLink, ApolloLink, concat } from "@apollo/client";
import { CombinedGraphQLErrors } from "@apollo/client/errors";
import { onError } from "@apollo/client/link/error";
import { Observable } from "rxjs";
import { clearAccessToken, getAccessToken, setAccessToken } from "./tokenStore";

const GRAPHQL_URI = `${(process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/api$/, "")}/graphql`;

const REFRESH_COOKIE_QUERY = `
  mutation RefreshToken {
    refreshToken {
      access
      clientId
      sessionId
      user {
        id
        email
        firstName
        lastName
        role
        phoneNumber
        profileImage
        is_superuser
      }
    }
  }
`;

export interface RefreshedSessionPayload {
  access: string;
  clientId?: string;
  sessionId?: string;
  user?: Record<string, unknown>;
}

const httpLink = createHttpLink({
  uri: GRAPHQL_URI,
  credentials: "include",
});

export const clearSessionStorage = () => {
  clearAccessToken();
  if (typeof window === "undefined") return;

  localStorage.removeItem("role");
  localStorage.removeItem("persist:auth");
  localStorage.removeItem("persist:root");
};

const clearSessionAndRedirect = () => {
  clearSessionStorage();
  if (typeof window === "undefined") return;

  if (window.location.pathname !== "/login") {
    window.location.replace("/login");
  }
};

let pendingRefresh: Promise<RefreshedSessionPayload | null> | null = null;

export const refreshSessionTokens = async (): Promise<RefreshedSessionPayload | null> => {
  if (typeof window === "undefined") return null;

  if (!pendingRefresh) {
    pendingRefresh = (async () => {
      try {
        const response = await fetch(GRAPHQL_URI, {
          method: "POST",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ query: REFRESH_COOKIE_QUERY }),
        });

        if (!response.ok) {
          clearAccessToken();
          return null;
        }

        const payload = (await response.json()) as {
          data?: { refreshToken?: RefreshedSessionPayload };
          errors?: unknown[];
        };

        const refreshed = payload.data?.refreshToken;
        if (!refreshed?.access || payload.errors?.length) {
          clearAccessToken();
          return null;
        }

        setAccessToken(refreshed.access);
        return refreshed;
      } catch {
        clearAccessToken();
        return null;
      } finally {
        pendingRefresh = null;
      }
    })();
  }

  return pendingRefresh;
};

const authMiddleware = new ApolloLink((operation, forward) => {
  const token = getAccessToken();
  const prevHeaders = (operation.getContext().headers as Record<string, string> | undefined) ?? {};

  operation.setContext({
    headers: {
      ...prevHeaders,
      authorization: token ? `Bearer ${token}` : "",
    },
  });
  return forward(operation);
});

const PUBLIC_AUTH_OPERATIONS = new Set(["Login", "Register", "RefreshToken", "Logout"]);

const authErrorLink = onError(({ error, operation, forward }) => {
  const isUnauthenticated =
    CombinedGraphQLErrors.is(error) &&
    error.errors.some((graphQLError) => graphQLError.extensions?.code === "UNAUTHENTICATED");

  if (!isUnauthenticated) {
    return;
  }

  if (operation.operationName && PUBLIC_AUTH_OPERATIONS.has(operation.operationName)) {
    return;
  }

  return new Observable((observer) => {
    refreshSessionTokens()
      .then((refreshed) => {
        if (!refreshed?.access) {
          clearSessionAndRedirect();
          observer.error(error);
          return;
        }

        const prevHeaders = (operation.getContext().headers as Record<string, string> | undefined) ?? {};
        operation.setContext({
          headers: {
            ...prevHeaders,
            authorization: `Bearer ${refreshed.access}`,
          },
        });

        forward(operation).subscribe({
          next: (result) => observer.next(result),
          error: (retryError) => observer.error(retryError),
          complete: () => observer.complete(),
        });
      })
      .catch((refreshError) => {
        clearSessionAndRedirect();
        observer.error(refreshError);
      });
  });
});

export const apolloClient = new ApolloClient({
  link: authErrorLink.concat(concat(authMiddleware, httpLink)),
  cache: new InMemoryCache(),
});
