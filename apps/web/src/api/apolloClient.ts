import { ApolloClient, InMemoryCache, createHttpLink, ApolloLink, concat } from "@apollo/client";
import { CombinedGraphQLErrors } from "@apollo/client/errors";
import { onError } from "@apollo/client/link/error";

const httpLink = createHttpLink({
  uri: `${(process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/api$/, "")}/graphql`,
});

const clearSessionAndRedirect = () => {
  if (typeof window === "undefined") return;

  localStorage.removeItem("accessToken");
  localStorage.removeItem("refreshToken");
  localStorage.removeItem("role");
  localStorage.removeItem("persist:root");

  if (window.location.pathname !== "/login") {
    window.location.replace("/login");
  }
};

const authMiddleware = new ApolloLink((operation, forward) => {
  const token = typeof window !== "undefined" ? localStorage.getItem("accessToken") : null;
  operation.setContext({
    headers: {
      authorization: token && token !== "undefined" ? `Bearer ${token}` : "",
    },
  });
  return forward(operation);
});

const authErrorLink = onError(({ error }) => {
  if (
    CombinedGraphQLErrors.is(error) &&
    error.errors.some((graphQLError) => graphQLError.extensions?.code === "UNAUTHENTICATED")
  ) {
    clearSessionAndRedirect();
  }
});

export const apolloClient = new ApolloClient({
  link: authErrorLink.concat(concat(authMiddleware, httpLink)),
  cache: new InMemoryCache(),
});
